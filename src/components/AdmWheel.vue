<template>
  <figure class="wheel">
    <svg
      class="wheel__svg"
      viewBox="0 0 440 520"
      role="group"
      aria-label="Siklus TOGAF ADM: Preliminary, fase A sampai H, dan Requirements Management di tengah"
    >
      <!-- cincin siklus + panah searah jarum jam -->
      <circle :cx="CX" :cy="CY" :r="R" class="ring" />
      <path
        v-for="a in arrows"
        :key="'ar' + a.k"
        class="ring-arrow"
        d="M -5 -6 L 6 0 L -5 6 Z"
        :transform="`translate(${a.x} ${a.y}) rotate(${a.deg})`"
      />

      <!-- jari-jari ke Requirements Management -->
      <line
        v-for="n in ring"
        :key="'sp' + n.id"
        class="spoke"
        :x1="CX + (RM_R + 4) * n.cos"
        :y1="CY + (RM_R + 4) * n.sin"
        :x2="CX + (R - NODE_R - 4) * n.cos"
        :y2="CY + (R - NODE_R - 4) * n.sin"
      />

      <!-- Preliminary -> A -->
      <line class="link" :x1="CX" :y1="PRE_Y + PRE_R" :x2="CX" :y2="CY - R - NODE_R - 2" />

      <!-- Preliminary -->
      <g
        class="node"
        :class="stateClass('preliminary')"
        role="button"
        tabindex="0"
        :aria-pressed="active === 'preliminary'"
        aria-label="Preliminary"
        @click="pick('preliminary')"
        @keydown.enter.prevent="pick('preliminary')"
        @keydown.space.prevent="pick('preliminary')"
      >
        <title>{{ tip('preliminary', 'Preliminary') }}</title>
        <circle :cx="CX" :cy="PRE_Y" :r="PRE_R" class="node__c" />
        <text :x="CX" :y="PRE_Y + 4" class="node__t node__t--pre">Preliminary</text>
      </g>

      <!-- Fase A–H -->
      <g
        v-for="n in ring"
        :key="n.id"
        class="node"
        :class="stateClass(n.id)"
        role="button"
        tabindex="0"
        :aria-pressed="active === n.id"
        :aria-label="'Fase ' + n.letter + ' ' + n.full + (isDim(n.id) ? ' (di luar lingkup penerapan)' : '')"
        @click="pick(n.id)"
        @keydown.enter.prevent="pick(n.id)"
        @keydown.space.prevent="pick(n.id)"
      >
        <title>{{ tip(n.id, n.letter + '. ' + n.full) }}</title>
        <circle :cx="n.x" :cy="n.y" :r="NODE_R" class="node__c" />
        <text :x="n.x" :y="n.y + (n.lines.length === 3 ? -14 : -9)" class="node__l">{{ n.letter }}</text>
        <text
          v-for="(ln, i) in n.lines"
          :key="i"
          :x="n.x"
          :y="n.y + (n.lines.length === 3 ? 3 : 8) + i * 10"
          class="node__t"
        >{{ ln }}</text>
      </g>

      <!-- Requirements Management -->
      <g
        class="node node--rm"
        :class="stateClass('rm')"
        role="button"
        tabindex="0"
        :aria-pressed="active === 'rm'"
        aria-label="Requirements Management"
        @click="pick('rm')"
        @keydown.enter.prevent="pick('rm')"
        @keydown.space.prevent="pick('rm')"
      >
        <title>{{ tip('rm', 'Requirements Management') }}</title>
        <circle :cx="CX" :cy="CY" :r="RM_R" class="node__c" />
        <text :x="CX" :y="CY - 2" class="node__t node__t--rm">Requirements</text>
        <text :x="CX" :y="CY + 12" class="node__t node__t--rm">Management</text>
      </g>
    </svg>
    <figcaption v-if="$slots.default" class="wheel__cap"><slot /></figcaption>
  </figure>
</template>

<script setup>
// Roda TOGAF ADM standar (9 fase + Requirements Management), digambar langsung sebagai SVG
// agar setiap fase dapat diklik dan diredupkan. DERA tidak menambah fase ADM.
const props = defineProps({
  active: { type: String, default: null },
  dim: { type: Array, default: () => [] }, // fase yang diredupkan, mis. ['g', 'h']
  dimNote: { type: String, default: 'di luar lingkup penerapan' },
});
const emit = defineEmits(['select']);

const CX = 220;
const CY = 300;
const R = 160;
const NODE_R = 46;
const RM_R = 62;
const PRE_Y = 44;
const PRE_R = 38;

const FASE = [
  { id: 'a', letter: 'A', full: 'Architecture Vision', lines: ['Architecture', 'Vision'] },
  { id: 'b', letter: 'B', full: 'Business Architecture', lines: ['Business', 'Architecture'] },
  { id: 'c', letter: 'C', full: 'Information Systems Architectures', lines: ['Information', 'Systems', 'Architectures'] },
  { id: 'd', letter: 'D', full: 'Technology Architecture', lines: ['Technology', 'Architecture'] },
  { id: 'e', letter: 'E', full: 'Opportunities and Solutions', lines: ['Opportunities', 'and Solutions'] },
  { id: 'f', letter: 'F', full: 'Migration Planning', lines: ['Migration', 'Planning'] },
  { id: 'g', letter: 'G', full: 'Implementation Governance', lines: ['Implementation', 'Governance'] },
  { id: 'h', letter: 'H', full: 'Architecture Change Management', lines: ['Architecture', 'Change', 'Management'] },
];

const rad = (d) => (d * Math.PI) / 180;
const ring = FASE.map((f, k) => {
  const deg = -90 + k * 45; // A di atas, lalu searah jarum jam
  const cos = Math.cos(rad(deg));
  const sin = Math.sin(rad(deg));
  return { ...f, cos, sin, x: CX + R * cos, y: CY + R * sin };
});
const arrows = FASE.map((_, k) => {
  const deg = -90 + k * 45 + 22.5;
  return { k, deg: deg + 90, x: CX + R * Math.cos(rad(deg)), y: CY + R * Math.sin(rad(deg)) };
});

const isDim = (id) => props.dim.includes(id);
function stateClass(id) {
  return { 'is-active': props.active === id, 'is-dim': isDim(id) };
}
function tip(id, name) {
  return isDim(id) ? `${name} — ${props.dimNote}` : name;
}
function pick(id) {
  emit('select', id);
}
</script>

<style scoped>
.wheel { margin: 0; }
.wheel__svg { display: block; width: 100%; max-width: 430px; height: auto; margin: 0 auto; font-family: inherit; }

.ring { fill: none; stroke: #e6e9f0; stroke-width: 12; }
.ring-arrow { fill: #8f99ad; }
.spoke { stroke: #c9cfda; stroke-width: 1.5; stroke-dasharray: 3 4; }
.link { stroke: #8f99ad; stroke-width: 2.5; }

.node { cursor: pointer; outline: none; }
.node__c { fill: #24345a; stroke: #24345a; stroke-width: 2; transition: fill 0.15s ease, stroke 0.15s ease; }
.node__l { fill: #f8ce45; font-size: 19px; font-weight: 800; text-anchor: middle; pointer-events: none; }
.node__t { fill: #ffffff; font-size: 8.8px; font-weight: 600; text-anchor: middle; pointer-events: none; }
.node__t--pre { font-size: 11.5px; font-weight: 700; }

.node:hover .node__c,
.node:focus-visible .node__c { stroke: #f8ce45; stroke-width: 4; }

.node.is-active .node__c { fill: #fa6800; stroke: #fa6800; }
.node.is-active .node__l { fill: #ffffff; }

.node.is-dim .node__c { fill: #eef0f4; stroke: #b8bfcc; stroke-dasharray: 4 3; }
.node.is-dim .node__l,
.node.is-dim .node__t { fill: #8a93a6; }
.node.is-dim.is-active .node__c { fill: #fff1e6; stroke: #fa6800; stroke-width: 3; stroke-dasharray: none; }

.node--rm .node__c { fill: #fff8e6; stroke: #c68a12; }
.node--rm .node__t--rm { fill: #17213a; font-size: 11px; font-weight: 700; }
.node--rm.is-active .node__c { fill: #fa6800; stroke: #fa6800; }
.node--rm.is-active .node__t--rm { fill: #ffffff; }

.wheel__cap { margin-top: 0.6rem; text-align: center; font-size: 0.84rem; color: #6b7488; line-height: 1.5; }

@media (prefers-reduced-motion: reduce) {
  .node__c { transition: none; }
}
</style>
