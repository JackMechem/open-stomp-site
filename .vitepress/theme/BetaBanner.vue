<script setup lang="ts">
// Above every page of the beta docs (the site's beta/ build): what they are, and the same page in the stable docs.
import { computed } from "vue";
import { useData, useRoute } from "vitepress";

const { site, theme } = useData();
const route = useRoute();
// the page's path without this build's base, under the stable docs' base (a plain link: another build)
const stable = computed(() => theme.value.stableRoot + route.path.slice(site.value.base.length));
</script>

<template>
  <div v-if="theme.channel === 'beta'" class="beta-banner">
    <strong>Beta docs</strong>
    <span>
      For the newest betas<template v-if="theme.betaText"> ({{ theme.betaText }})</template> and what's on the way: some
      of this isn't in the stable release yet.
    </span>
    <a :href="stable" target="_self">This page in the stable docs</a>
  </div>
</template>

<style scoped>
.beta-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  margin-bottom: 24px;
  padding: 10px 14px;
  border: 1px solid var(--vp-c-warning-2);
  border-left-width: 4px;
  border-radius: 8px;
  background: var(--vp-c-warning-soft);
  font-size: 14px;
  line-height: 1.5;
}
.beta-banner a {
  margin-left: auto;
  color: var(--vp-c-brand-1);
  font-weight: 500;
  white-space: nowrap;
}
</style>
