import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import Reamp from "./Reamp.vue";
import PedalDemo from "./PedalDemo.vue";
import "./custom.css";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("Reamp", Reamp);
    app.component("PedalDemo", PedalDemo);
  },
} satisfies Theme;
