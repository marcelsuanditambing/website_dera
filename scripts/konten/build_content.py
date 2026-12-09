"""Bangun data konten website DERA dari naskah tesis (docx).

Keluaran:
  src/data/dera/dera.json              Bab III (DERA) — publik, ikut bundel
  server/protected-data/arsitektur.json  Bab IV (penerapan Kemhan RI) — terkunci login
  server/protected-data/roadmap.json     Fase E–F (paket pekerjaan & roadmap) — terkunci login

Pakai (dari akar repo):  python3 scripts/konten/build_content.py <tesis.docx> .
"""
import copy
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from docx_blocks import extract, find  # noqa: E402
from names import NAMES  # noqa: E402

DOCX, PROJ = sys.argv[1], sys.argv[2]
tree = extract(DOCX)

# lebar tampilan gambar (opsional) agar gambar tegak tidak terlalu tinggi
LEBAR = {'III.3': '78%', 'III.6': '86%', 'IV.12': '62%', 'IV.8': '92%', 'IV.6': '92%'}


def rapikan(blocks):
    out = []
    for b in blocks:
        b = {k: v for k, v in b.items() if not k.startswith('_')}
        if b['t'] == 'p':
            v = b['v']
            if re.match(r'^[“"].{20,600}[”"]\.?$', v):
                out.append({'t': 'quote', 'v': v})
                continue
        if b['t'] == 'fig':
            no = b.get('no')
            if not no or no not in NAMES:
                continue  # gambar di luar daftar (mis. lampiran)
            b['src'] = '/api/assets/' + NAMES[no]
            if no in LEBAR:
                b['w'] = LEBAR[no]
        out.append(b)
    return out


def gambar_setelah_rujukan(blocks):
    """Bila paragraf penjelas ("Gambar X menunjukkan ...") terletak sebelum gambarnya,
    pindahkan gambar ke tepat setelah paragraf yang pertama kali merujuknya."""
    blocks = list(blocks)
    for j, b in enumerate(list(blocks)):
        if b['t'] != 'fig' or not b.get('no'):
            continue
        ref = 'Gambar ' + b['no']
        i = next((k for k, x in enumerate(blocks[:j]) if x['t'] == 'p' and ref in x['v']), None)
        if i is None or i + 1 >= j:
            continue
        antara = blocks[i + 1:j]
        if all(x['t'] == 'p' and x['v'].startswith(ref) for x in antara):
            blocks.pop(j)
            blocks.insert(i + 1, b)
    return blocks


def bagian(no, judul=None, dalam=True):
    """Satu subbab beserta seluruh sub-subbabnya (rekursif) sebagai section."""
    n = find(tree, no)
    if n is None:
        raise SystemExit(f'Subbab {no} tidak ditemukan')
    sec = {'no': n['no'], 'title': judul or n['title'], 'blocks': gambar_setelah_rujukan(rapikan(n['blocks']))}
    if dalam and n['children']:
        sec['subsections'] = [bagian(c['no']) for c in n['children']]
    return sec


def tabel(no_subbab, no_tabel):
    n = find(tree, no_subbab)
    for b in n['blocks']:
        if b['t'] == 'table' and b.get('no') == no_tabel:
            return b
    raise SystemExit(f'Tabel {no_tabel} tidak ditemukan di {no_subbab}')


# ============================================================================
# 1. DERA (Bab III) — publik
# ============================================================================
s324 = find(tree, 'III.2.4')
blk = rapikan(s324['blocks'])
iMeta = next(i for i, b in enumerate(blk) if b['t'] == 'p' and b['v'].startswith('Komponen DERA dihubungkan'))
struktur_blocks, metamodel_blocks = blk[:iMeta], blk[iMeta:]

kebutuhan = {
    'id': 'kebutuhan', 'label': 'Kebutuhan (KR)', 'no': 'III.1',
    'title': 'Kebutuhan Arsitektur Referensi',
    'blocks': rapikan(find(tree, 'III.1')['blocks']),
    'subsections': [bagian('III.1.3')],
}
metamodel = {
    'id': 'metamodel', 'label': 'Metamodel DERA', 'no': 'III.2.4',
    'title': 'Metamodel DERA', 'blocks': metamodel_blocks,
}

KOMPONEN = {
    'fondasi': [
        ('tujuan', 'III.3.1', 'Tujuan strategis dan ruang lingkup'),
        ('prinsip', 'III.3.2', 'Prinsip arsitektur'),
        ('kosakata', 'III.3.3', 'Kosakata'),
    ],
    'model': [
        ('crm', 'III.4.1', 'Capability Reference Model'),
        ('bra', 'III.4.2', 'BRA'),
        ('dra', 'III.4.3', 'DRA'),
        ('ara', 'III.4.4', 'ARA'),
        ('tra', 'III.4.5', 'TRA'),
        ('pola', 'III.4.6', 'Pola lintas domain'),
        ('aspek', 'III.4.7', 'Aspek lintas domain'),
        ('abb', 'III.4.8', 'Standar dan building blocks'),
        ('kebijakan', 'III.4.9', 'Penautan kebijakan'),
    ],
    'panduan': [
        ('continuum', 'III.5.1', 'Enterprise Continuum'),
        ('adm', 'III.5.2', 'Pemanfaatan pada ADM'),
        ('adopsi', 'III.5.3', 'Adopsi dan penyesuaian'),
        ('kesesuaian', 'III.5.4', 'Kriteria kesesuaian'),
    ],
}
LAPIS = [
    ('fondasi', 'III.3', 'Fondasi'),
    ('model', 'III.4', 'Model Referensi'),
    ('panduan', 'III.5', 'Panduan Penerapan'),
]

lapis = []
for lid, no, judul in LAPIS:
    n = find(tree, no)
    kom = []
    for kid, kno, label in KOMPONEN[lid]:
        sec = bagian(kno)
        kom.append({'id': kid, 'label': label, 'no': kno, 'title': sec['title'],
                    'blocks': sec['blocks'], 'subsections': sec.get('subsections', [])})
    lapis.append({'id': lid, 'no': no, 'title': judul, 'judul': n['title'],
                  'intro': rapikan(n['blocks']), 'komponen': kom})

# Tabel III.23: pemanfaatan DERA per fase ADM
ID_FASE = {
    'Preliminary': 'preliminary', 'A': 'a', 'B': 'b', 'C': 'c', 'D': 'd', 'E': 'e', 'F': 'f',
    'G': 'g', 'H': 'h', 'Requirements Management': 'rm',
}


def id_fase(teks):
    teks = teks.strip()
    if teks in ID_FASE:
        return ID_FASE[teks]
    m = re.match(r'^([A-H])\.', teks)
    return ID_FASE[m.group(1)] if m else None


t323 = tabel('III.5.2', 'III.23')
adm = {}
for r in t323['rows']:
    fid = id_fase(r[0])
    if fid:
        adm[fid] = {'fase': r[0], 'komponen': r[1], 'pemanfaatan': r[2]}

def semua_paragraf(n, acc):
    for b in n.get('blocks', []):
        if b['t'] == 'p':
            acc.append(b['v'])
    for c in n.get('children', []):
        semua_paragraf(c, acc)
    return acc


PARAGRAF = semua_paragraf(tree, [])
hero = next(v for v in PARAGRAF if 'selanjutnya disebut Defense Enterprise Reference Architecture' in v)
hero = re.sub(r'^Berdasarkan uraian tersebut, penelitian ini merancang', 'Penelitian ini merancang', hero)
c6isr = re.search(r'C6ISR \(([^)]+)\)', next(v for v in PARAGRAF if 'C6ISR (Command' in v)).group(1)

dera = {
    'sumber': 'Bab III tesis — dihasilkan otomatis oleh scripts/konten/build_content.py',
    'hero': hero,
    'c6isr': c6isr,
    'struktur': {'no': 'III.2.4', 'title': 'Struktur DERA', 'blocks': struktur_blocks},
    'lapis': lapis,
    'penghubung': [metamodel, kebutuhan],
    'adm': adm,
}

# ============================================================================
# 2. Penerapan pada Kemhan RI (Bab IV) — terkunci
# ============================================================================
t41 = tabel('IV.1', 'IV.1')
ringkas = {}
for r in t41['rows']:
    fid = id_fase(r[0])
    if fid:
        ringkas[fid] = {'komponen': r[1], 'keluaran': r[2], 'subbab': r[3]}


def fase(fid, no, letter, judul):
    n = find(tree, no)
    p = {'id': fid, 'letter': letter, 'no': no, 'title': judul,
         'intro': rapikan(n['blocks']), 'ringkas': ringkas.get(fid)}
    if fid == 'c':
        p['subDomains'] = []
        for c in n['children']:
            sd = {'id': 'data' if 'Data' in c['title'] else 'aplikasi', 'no': c['no'], 'title': c['title'],
                  'intro': rapikan(c['blocks']),
                  'sections': [bagian(cc['no']) for cc in c['children']]}
            p['subDomains'].append(sd)
    else:
        p['sections'] = [bagian(c['no']) for c in n['children']]
    return p


overview = bagian('IV.1')
fig_iii8 = next(b for b in lapis[2]['komponen'][1]['blocks'] if b['t'] == 'fig' and b['no'] == 'III.8')
overview['blocks'].append(fig_iii8)
luar_lingkup = next(b['v'] for b in overview['blocks'] if b['t'] == 'p' and b['v'].startswith('2. Fase ADM'))
luar_lingkup = re.sub(r'^\d+\.\s*Fase ADM\.\s*', '', luar_lingkup)

arsitektur = {
    'sumber': 'Bab IV tesis — dihasilkan otomatis oleh scripts/konten/build_content.py',
    'overview': overview,
    'luarLingkup': luar_lingkup,
    'phases': [
        fase('preliminary', 'IV.2', 'P', 'Preliminary'),
        fase('a', 'IV.3', 'A', 'Architecture Vision'),
        fase('b', 'IV.4', 'B', 'Business Architecture'),
        fase('c', 'IV.5', 'C', 'Information Systems Architectures'),
        fase('d', 'IV.6', 'D', 'Technology Architecture'),
        fase('e', 'IV.7', 'E', 'Opportunities and Solutions'),
        fase('f', 'IV.8', 'F', 'Migration Planning'),
    ],
}
# bagian IV.1: judul tabel IV.1 & teks sudah termasuk di overview

# ============================================================================
# 3. Roadmap (Fase E–F) — terkunci
# ============================================================================
def baris_wp(t, kolom_kode=0):
    res = {}
    for r in t['rows']:
        k = r[kolom_kode].strip()
        if re.match(r'^WP-\d\d$', k):
            res[k] = r
    return res


t28 = baris_wp(tabel('IV.7.3', 'IV.28'))
t29 = tabel('IV.7.3', 'IV.29')
t30 = baris_wp(tabel('IV.7.4', 'IV.30'))
t33 = baris_wp(tabel('IV.8.2', 'IV.33'))
t34 = baris_wp(tabel('IV.8.3', 'IV.34'))
t07 = tabel('IV.3.1', 'IV.7')
t35 = tabel('IV.8.4', 'IV.35')
t31 = tabel('IV.7.5', 'IV.31')

tujuan = {r[0].strip(): r[1] for r in t07['rows']}
abb_wp = {}
for r in t29['rows']:
    for k in re.findall(r'WP-\d\d', r[2]):
        abb_wp.setdefault(k, []).append({'abb': r[0], 'sbb': r[1]})

wp = []
for kode in sorted(t28):
    r28, r30, r33, r34 = t28[kode], t30.get(kode), t33.get(kode), t34.get(kode)
    nums = [x.strip() for x in r33[1].split(',')] if r33 else []
    wp.append({
        'kode': kode,
        'nama': r28[1],
        'inisiatif': [x.strip() for x in r28[2].split(';') if x.strip()],
        'pj': r28[3],
        'tujuan': [{'no': n, 'teks': tujuan.get(n, '')} for n in nums],
        'sarana': r33[2] if r33 else '',
        'biaya': r33[3] if r33 else '',
        'skor': dict(zip(['manfaat', 'biaya', 'kesiapan', 'ketergantungan', 'total'], r34[1:6])) if r34 else None,
        'prioritas': r34[6] if r34 else '',
        'kesiapan': r30[1] if r30 else '',
        'risiko': r30[2] if r30 else '',
        'mitigasi': r30[3] if r30 else '',
        'abb': abb_wp.get(kode, []),
    })

# tahap migrasi + kolom transisi per domain
kolom = t31['header'][1:]
tahap = []
for i, r in enumerate(t35['rows']):
    trans = [{'domain': row[0], 'isi': row[i + 1]} for row in t31['rows']] if i < len(kolom) else []
    tahap.append({'nama': r[0], 'periode': r[1], 'fokus': r[2], 'keputusan': r[3],
                  'kolomTransisi': kolom[i] if i < len(kolom) else '', 'transisi': trans})

roadmap_sec = bagian('IV.7.6')
paket_sec = find(tree, 'IV.7.3')
fig14 = [b for b in rapikan(paket_sec['blocks']) if b['t'] == 'fig']
i14 = next(i for i, b in enumerate(paket_sec['blocks']) if b['t'] == 'fig')
teks14 = [b for b in rapikan(paket_sec['blocks'][i14 - 1:i14 + 3]) if b['t'] == 'p']

# teks pengantar Gambar IV.14 lebih dulu, lalu gambar, lalu penjelasannya
ketergantungan = teks14[:1] + fig14 + teks14[1:]

roadmap = {
    'sumber': 'Subbab IV.7–IV.8 tesis — dihasilkan otomatis oleh scripts/konten/build_content.py',
    'roadmap': roadmap_sec,
    'ketergantungan': {'blocks': ketergantungan},
    'wp': wp,
    'tahap': tahap,
    'prioritasTeks': [b for b in rapikan(find(tree, 'IV.8.3')['blocks']) if b['t'] != 'table'],
    'tabel': {'IV.31': t31, 'IV.35': t35},
}

# ============================================================================
os.makedirs(os.path.join(PROJ, 'src/data/dera'), exist_ok=True)
with open(os.path.join(PROJ, 'src/data/dera/dera.json'), 'w', encoding='utf-8') as f:
    json.dump(dera, f, ensure_ascii=False, indent=1)
with open(os.path.join(PROJ, 'server/protected-data/arsitektur.json'), 'w', encoding='utf-8') as f:
    json.dump(arsitektur, f, ensure_ascii=False, indent=1)
with open(os.path.join(PROJ, 'server/protected-data/roadmap.json'), 'w', encoding='utf-8') as f:
    json.dump(roadmap, f, ensure_ascii=False, indent=1)

# ringkasan
def hitung(x):
    if isinstance(x, dict):
        return sum(hitung(v) for v in x.values()) + (1 if x.get('t') else 0)
    if isinstance(x, list):
        return sum(hitung(v) for v in x)
    return 0
print('dera.json blok:', hitung(dera), '| arsitektur.json blok:', hitung(arsitektur), '| roadmap.json blok:', hitung(roadmap))
figs = set()
def cari(x):
    if isinstance(x, dict):
        if x.get('t') == 'fig':
            figs.add(x['no'])
        for v in x.values():
            cari(v)
    elif isinstance(x, list):
        for v in x:
            cari(v)
cari([dera, arsitektur, roadmap])
print('gambar dipakai:', sorted(figs, key=lambda s: (s.split('.')[0], int(s.split('.')[1]))))
print('WP:', [(w['kode'], w['prioritas'], len(w['abb'])) for w in wp])
print('fase ADM DERA:', list(adm))
