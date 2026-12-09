<template>
  <section class="st" :class="'st--d' + Math.min(depth, 2)">
    <component :is="tag" class="st-title">
      <span v-if="sec.no" class="st-no">{{ sec.no }}</span>{{ sec.title }}
    </component>
    <PhaseBlocks :blocks="sec.blocks || []" />
    <SectionTree v-for="s in sec.subsections || []" :key="s.no || s.title" :sec="s" :depth="depth + 1" />
  </section>
</template>

<script setup>
// Satu subbab tesis beserta sub-subbabnya (rekursif), mis. IV.4.4 -> IV.4.4.1–3.
import { computed } from 'vue';
import PhaseBlocks from './PhaseBlocks.vue';

const props = defineProps({
  sec: { type: Object, required: true },
  depth: { type: Number, default: 0 },
});
const tag = computed(() => ['h3', 'h4', 'h5'][Math.min(props.depth, 2)]);
</script>

<style scoped>
.st { margin: 0 0 2rem; }
.st-title { color: #17213a; letter-spacing: -0.01em; line-height: 1.3; }
.st-no { color: #c68a12; font-weight: 800; margin-right: 0.55rem; font-variant-numeric: tabular-nums; }

.st--d0 > .st-title {
  font-size: 1.28rem;
  margin: 1.6rem 0 0.9rem;
  padding-bottom: 0.4rem;
  border-bottom: 2px solid #e2e5ea;
}
.st--d1,
.st--d2 { margin: 1.25rem 0 1.5rem; padding-left: 1rem; border-left: 3px solid #f8ce45; }
.st--d1 > .st-title { font-size: 1.08rem; margin: 0 0 0.7rem; }
.st--d2 > .st-title { font-size: 1rem; margin: 0 0 0.6rem; }
</style>
