"""Ekstraksi isi naskah tesis (docx) menjadi blok untuk website DERA.

Menghasilkan pohon bagian berdasarkan gaya judul (Bab, SubBab, SubSubBab,
SubsubsubbabHeading4) dan blok isi:
  {t:'p', v}                      paragraf (butir bernomor sudah diberi nomor)
  {t:'fig', no, cap}              gambar (no = 'IV.15'); src diisi belakangan
  {t:'table', no, title, header, rows}
"""
import re
import sys
import zipfile
from lxml import etree

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006'
WPS = 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape'
V = 'urn:schemas-microsoft-com:vml'
q = lambda t: '{%s}%s' % (W, t)

HEAD = {'Bab': 1, 'SubBab': 2, 'SubSubBab': 3, 'SubsubsubbabHeading4': 4}


def clean(s):
    s = s.replace(' ', ' ').replace(' ', ' ').replace(' ', ' ')
    s = re.sub(r'[ \t]+', ' ', s)
    return s.strip()


class Doc:
    def __init__(self, path):
        z = zipfile.ZipFile(path)
        self.root = etree.fromstring(z.read('word/document.xml'))
        # buang konten alternatif (Fallback VML) dan teks terhapus
        for fb in list(self.root.iter('{%s}Fallback' % MC)):
            fb.getparent().remove(fb)
        for d in list(self.root.iter(q('del'))):
            d.getparent().remove(d)
        self.num = self._numbering(z)
        self.counters = {}

    # ---- penomoran daftar --------------------------------------------------
    def _numbering(self, z):
        try:
            nx = etree.fromstring(z.read('word/numbering.xml'))
        except KeyError:
            return {}
        absmap = {}
        for an in nx.findall(q('abstractNum')):
            aid = an.get(q('abstractNumId'))
            lv = {}
            for l in an.findall(q('lvl')):
                il = int(l.get(q('ilvl')))
                fmt = l.find(q('numFmt'))
                txt = l.find(q('lvlText'))
                st = l.find(q('start'))
                lv[il] = {
                    'fmt': fmt.get(q('val')) if fmt is not None else 'decimal',
                    'text': txt.get(q('val')) if txt is not None else '%1.',
                    'start': int(st.get(q('val'))) if st is not None else 1,
                }
            absmap[aid] = lv
        res = {}
        for n in nx.findall(q('num')):
            nid = n.get(q('numId'))
            aid = n.find(q('abstractNumId')).get(q('val'))
            lv = {k: dict(v) for k, v in absmap.get(aid, {}).items()}
            for ov in n.findall(q('lvlOverride')):
                il = int(ov.get(q('ilvl')))
                so = ov.find(q('startOverride'))
                if so is not None and il in lv:
                    lv[il]['start'] = int(so.get(q('val')))
            res[nid] = lv
        return res

    def _label(self, p):
        ppr = p.find(q('pPr'))
        if ppr is None:
            return None
        npr = ppr.find(q('numPr'))
        if npr is None:
            return None
        nid_el = npr.find(q('numId'))
        il_el = npr.find(q('ilvl'))
        if nid_el is None:
            return None
        nid = nid_el.get(q('val'))
        il = int(il_el.get(q('val'))) if il_el is not None else 0
        lv = self.num.get(nid, {}).get(il)
        if not lv or nid == '0':
            return None
        key = (nid, il)
        cur = self.counters.get(key, lv['start'] - 1) + 1
        self.counters[key] = cur
        # level lebih dalam diulang saat level induk bertambah
        for k in list(self.counters):
            if k[0] == nid and k[1] > il:
                del self.counters[k]
        fmt = lv['fmt']
        if fmt == 'bullet':
            return '•'
        if fmt == 'lowerLetter':
            v = chr(ord('a') + cur - 1)
        elif fmt == 'upperLetter':
            v = chr(ord('A') + cur - 1)
        elif fmt == 'lowerRoman':
            v = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'][cur - 1]
        else:
            v = str(cur)
        return lv['text'].replace('%' + str(il + 1), v)

    # ---- teks -----------------------------------------------------------------
    @staticmethod
    def ptext(p, skip_txbx=True):
        out = []
        for el in p.iter():
            if skip_txbx and el.tag in ('{%s}txbxContent' % W,):
                continue
            if el.tag == q('t'):
                # lewati teks di dalam kotak teks bila diminta
                anc = el.getparent()
                inside = False
                while anc is not None and anc is not p:
                    if anc.tag == q('txbxContent'):
                        inside = True
                        break
                    anc = anc.getparent()
                if skip_txbx and inside:
                    continue
                out.append(el.text or '')
            elif el.tag == q('tab'):
                out.append(' ')
            elif el.tag in (q('br'), q('cr')):
                out.append('\n')
        return clean(''.join(out)) if '\n' not in ''.join(out) else '\n'.join(clean(x) for x in ''.join(out).split('\n'))

    @staticmethod
    def style(p):
        s = p.find(q('pPr') + '/' + q('pStyle'))
        return s.get(q('val')) if s is not None else ''

    @staticmethod
    def has_image(p):
        return bool(p.xpath('.//a:blip', namespaces={'a': A}))

    @staticmethod
    def txbx_texts(p):
        res = []
        for tb in p.iter(q('txbxContent')):
            for pp in tb.iter(q('p')):
                t = ''.join(x.text or '' for x in pp.iter(q('t')))
                t = clean(t)
                if t:
                    res.append(t)
        return res


CAP_RE = re.compile(r'^(Gambar|Tabel)\s+([IVX]+|[A-E])\.\s?(\d+)\s*(.*)$')


def parse_cap(t):
    m = CAP_RE.match(t)
    if not m:
        return None
    return m.group(1), f'{m.group(2)}.{m.group(3)}', clean(m.group(4))


def extract(path):
    d = Doc(path)
    body = d.root.find(q('body'))
    tree = {'title': 'root', 'level': 0, 'blocks': [], 'children': []}
    stack = [tree]
    pending_table_cap = None
    figs_seen = set()

    def cur():
        return stack[-1]

    def add(b):
        cur()['blocks'].append(b)

    def cell_text(tc):
        parts = []
        for p in tc.iter(q('p')):
            lab = d._label(p)
            t = d.ptext(p)
            if not t:
                continue
            parts.append(f'{lab} {t}' if lab and lab != '•' else (f'• {t}' if lab == '•' else t))
        return '\n'.join(parts)

    for el in body:
        tag = etree.QName(el).localname
        if tag == 'p':
            st = d.style(el)
            t = d.ptext(el)
            if st in HEAD and t:
                lvl = HEAD[st]
                while stack and stack[-1]['level'] >= lvl:
                    stack.pop()
                m = re.match(r'^((?:[IVX]+)(?:\.\s?\d+)*)\s*(.*)$', t)
                if lvl == 1:
                    m2 = re.match(r'^BAB\s+([IVX]+)\s+(.*)$', t)
                    no, title = (m2.group(1), m2.group(2)) if m2 else ('', t)
                else:
                    no, title = (m.group(1).replace(' ', ''), m.group(2)) if m else ('', t)
                node = {'no': no, 'title': clean(title), 'level': lvl, 'blocks': [], 'children': []}
                stack[-1]['children'].append(node)
                stack.append(node)
                continue
            # gambar: cari keterangan di kotak teks atau paragraf Caption berikutnya
            if d.has_image(el):
                caps = [parse_cap(x) for x in d.txbx_texts(el)]
                caps = [c for c in caps if c and c[0] == 'Gambar']
                body_text = t
                if body_text:
                    add({'t': 'p', 'v': body_text, '_raw': True})
                if caps:
                    no, cap = caps[0][1], caps[0][2]
                    if no not in figs_seen:
                        figs_seen.add(no)
                        add({'t': 'fig', 'no': no, 'cap': f'Gambar {no} {cap}'})
                else:
                    add({'t': 'fig', 'no': None, 'cap': ''})  # diisi dari Caption berikutnya
                continue
            if st == 'Caption':
                c = parse_cap(t)
                if c and c[0] == 'Tabel':
                    pending_table_cap = c
                    continue
                if c and c[0] == 'Gambar':
                    # isi gambar tanpa keterangan sebelumnya
                    blk = cur()['blocks']
                    for b in reversed(blk):
                        if b['t'] == 'fig' and b['no'] is None:
                            b['no'], b['cap'] = c[1], f'Gambar {c[1]} {c[2]}'
                            figs_seen.add(c[1])
                            break
                    else:
                        if c[1] not in figs_seen:
                            figs_seen.add(c[1])
                            add({'t': 'fig', 'no': c[1], 'cap': f'Gambar {c[1]} {c[2]}'})
                    continue
            if not t:
                continue
            lab = d._label(el)
            if lab:
                t = f'{lab} {t}' if lab != '•' else f'• {t}'
            add({'t': 'p', 'v': t})
        elif tag == 'tbl':
            rows = []
            for tr in el.findall(q('tr')):
                cells = [cell_text(tc) for tc in tr.findall(q('tc'))]
                rows.append(cells)
            if not rows:
                continue
            b = {'t': 'table', 'header': rows[0], 'rows': rows[1:]}
            if pending_table_cap:
                b['no'] = pending_table_cap[1]
                b['title'] = f'Tabel {pending_table_cap[1]} {pending_table_cap[2]}'
                pending_table_cap = None
            add(b)
    return tree


def find(tree, no):
    if tree.get('no') == no:
        return tree
    for c in tree['children']:
        r = find(c, no)
        if r:
            return r
    return None


if __name__ == '__main__':
    import json
    t = extract(sys.argv[1])
    print(json.dumps(t, ensure_ascii=False)[:2000])
