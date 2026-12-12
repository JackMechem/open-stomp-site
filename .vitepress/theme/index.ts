import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import { h } from "vue";
import Reamp from "./Reamp.vue";
import PedalDemo from "./PedalDemo.vue";
import BetaBanner from "./BetaBanner.vue";
import "./custom.css";

export default {
  extends: DefaultTheme,
  // the beta docs say so above every page (BetaBanner shows nothing in the stable docs)
  Layout: () => h(DefaultTheme.Layout, null, { "doc-before": () => h(BetaBanner) }),
  enhanceApp({ app }) {
    app.component("Reamp", Reamp);
    app.component("PedalDemo", PedalDemo);
  },
} satisfies Theme;
