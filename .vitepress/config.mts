import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, watch, writeFileSync } from "node:fs";
import { join, posix } from "node:path";
import { defineConfig, type DefaultTheme } from "vitepress";
import { CHANNEL, FIRMWARE, GH, LIB, MANAGER, SITE } from "./sources";

// The site's own pages are the home page, Download and Compatibility. The rest live next to the code they describe and
// are copied in when the site builds (git-ignored here):
//   firmware/                   open-stomp-firmware's docs/guide (its README.md is the section's index), and its
//                               effect SDK's guide (firmware/sdk/README.md) as firmware/sdk.md when there is one
//   manager/                    open-stomp-manager's docs, and its CHANGELOG.md
//   library/, protocol/, nam/   open-stomp-lib's docs, and its CHANGELOG.md
//   contribute/                 this repository's contribute.md as its index; each repository's CONTRIBUTING.md, the
//                               firmware's docs/dev pages and docs/VERSIONING.md, and this repository's README.md
// Where the checkouts are: sources.ts.

// Links to the live site become links inside it, so they work on a preview too (/api is the rustdoc, not a page, and
// /beta/ the other set of docs).
const local = (md: string) => md.replace(/https:\/\/open-stomp\.dev\/(?!api\/|beta\/)/g, "/");

function copyDocs(from: string, to: string, rename: Record<string, string> = {}) {
  rmSync(to, { recursive: true, force: true });
  if (!existsSync(from)) {
    console.warn(`${from} not found: that section will be empty`);
    mkdirSync(to, { recursive: true });
    return;
  }
  cpSync(from, to, { recursive: true });
  for (const [a, b] of Object.entries(rename)) if (existsSync(join(to, a))) cpSync(join(to, a), join(to, b)), rmSync(join(to, a));
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith(".md")) {
        let md = local(readFileSync(p, "utf8"));
        for (const [a, b] of Object.entries(rename)) md = md.replaceAll(`](${a}`, `](${b}`);
        writeFileSync(p, md);
      }
    }
  };
  walk(to);
}

// A changelog as a site page: its links are relative to the repository root, so point them at GitHub.
// whether the firmware has a CHANGELOG.md (from 1.1.0; older stable tags don't)
const fwChangelog = existsSync(join(FIRMWARE, "CHANGELOG.md"));

function changelog(repoDir: string, repo: string, out: string) {
  if (!existsSync(join(repoDir, "CHANGELOG.md"))) return;
  const md = readFileSync(join(repoDir, "CHANGELOG.md"), "utf8").replace(
    /\]\((?!https?:|#|mailto:)([^)\s]+)\)/g,
    (_, path: string) => `](${GH}/${repo}/blob/main/${path.replace(/^\.\//, "")})`,
  );
  writeFileSync(out, local(md));
}

// A page from a repository's root or its docs that isn't in a copied section (CONTRIBUTING.md, docs/dev/...): its
// relative links go to the site's page for that file when there is one (page()), else to the file on GitHub.
// Returns whether the file was there.
function repoPage(repoDir: string, repo: string, file: string, out: string, page: (path: string) => string | undefined) {
  const from = join(repoDir, file);
  if (!existsSync(from)) return false;
  const md = readFileSync(from, "utf8").replace(/\]\((?!https?:|#|mailto:|\/)([^)\s]+)\)/g, (_, link: string) => {
    const at = link.indexOf("#");
    const [path, hash] = at < 0 ? [link, ""] : [link.slice(0, at), link.slice(at)];
    const p = posix.normalize(posix.join(posix.dirname(file), path)).replace(/\/$/, "");
    return `](${page(p) ?? `${GH}/${repo}/blob/main/${p}`}${hash})`;
  });
  writeFileSync(out, local(md));
  return true;
}
// The site pages for files of each repository (a path from the repository's root), for repoPage
const md2page = (p: string, dir: string, to: string) => {
  if (p === dir) return `${to}/`;
  if (!p.startsWith(`${dir}/`) || !p.endsWith(".md")) return undefined;
  const name = p.slice(dir.length + 1, -3);
  return name === "README" || name === "index" ? `${to}/` : name.includes("/") ? undefined : `${to}/${name}`;
};
const CONTRIB_FIRMWARE: Record<string, string> = {
  "CONTRIBUTING.md": "firmware",
  "docs/dev/architecture.md": "firmware-architecture",
  "docs/VERSIONING.md": "firmware-versions",
};
const firmwarePage = (p: string) =>
  CONTRIB_FIRMWARE[p] ? `/contribute/${CONTRIB_FIRMWARE[p]}` : p === "firmware/sdk/README.md" ? "/firmware/sdk"
    : p === "CHANGELOG.md" && fwChangelog ? "/firmware/changelog" : md2page(p, "docs/guide", "/firmware");
const managerPage = (p: string) =>
  ({ "CONTRIBUTING.md": "/contribute/manager", "CHANGELOG.md": "/manager/changelog" })[p] ?? md2page(p, "docs", "/manager");
const libPage = (p: string) =>
  ({ "CONTRIBUTING.md": "/contribute/library", "CHANGELOG.md": "/library/changelog", "docs/compatibility.md": "/compatibility" })[p] ??
  md2page(p, "docs/library", "/library") ?? md2page(p, "docs/protocol", "/protocol") ?? md2page(p, "docs/nam", "/nam");
const sitePage = (p: string) => ({ "download.md": "/download", "compatibility.md": "/compatibility", "contribute.md": "/contribute/" })[p];

// contribute/: for contributors to any of the four repositories. A page a repository doesn't have yet (the stable
// docs come from releases) is left out, and links to it go to the beta docs (linkToBeta).
function contribute() {
  const to = join(SITE, "contribute");
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  writeFileSync(join(to, "index.md"), local(readFileSync(join(SITE, "contribute.md"), "utf8")));
  for (const [file, name] of Object.entries(CONTRIB_FIRMWARE))
    repoPage(FIRMWARE, "open-stomp-firmware", file, join(to, `${name}.md`), firmwarePage);
  repoPage(MANAGER, "open-stomp-manager", "CONTRIBUTING.md", join(to, "manager.md"), managerPage);
  repoPage(LIB, "open-stomp-lib", "CONTRIBUTING.md", join(to, "library.md"), libPage);
  repoPage(SITE, "open-stomp-site", "README.md", join(to, "site.md"), sitePage);
}

const syncs: Record<string, () => void> = {
  [join(FIRMWARE, "docs", "guide")]: () => {
    copyDocs(join(FIRMWARE, "docs", "guide"), join(SITE, "firmware"), { "README.md": "index.md" });
    const sdk = join(FIRMWARE, "firmware", "sdk", "README.md");
    if (existsSync(sdk)) writeFileSync(join(SITE, "firmware", "sdk.md"), local(readFileSync(sdk, "utf8")));
    changelog(FIRMWARE, "open-stomp-firmware", join(SITE, "firmware", "changelog.md"));
    // the home page's screen pictures, as public files (a hero image isn't bundled)
    rmSync(join(SITE, "public", "screens"), { recursive: true, force: true });
    if (existsSync(join(SITE, "firmware", "images"))) cpSync(join(SITE, "firmware", "images"), join(SITE, "public", "screens"), { recursive: true });
  },
  [join(MANAGER, "docs")]: () => {
    copyDocs(join(MANAGER, "docs"), join(SITE, "manager"));
    changelog(MANAGER, "open-stomp-manager", join(SITE, "manager", "changelog.md"));
    // until a Manager with Open Stomp support is out, the firmware's guide links here: a stand-in
    if (!existsSync(join(MANAGER, "docs", "open-stomp.md")))
      writeFileSync(
        join(SITE, "manager", "open-stomp.md"),
        "# Open Stomp firmware\n\nOpen Stomp Manager 0.11, the first version that installs and edits the " +
          "[Open Stomp firmware](/firmware/), isn't out yet. This page will tell you how to use it.\n\n" +
          "Until then the firmware installs from the command line (Linux): see " +
          "[the README](https://github.com/JackMechem/open-stomp-firmware#from-the-command-line-linux-advanced).\n",
      );
  },
  [join(LIB, "docs")]: () => {
    for (const d of ["library", "protocol", "nam"]) copyDocs(join(LIB, "docs", d), join(SITE, d));
    changelog(LIB, "open-stomp-lib", join(SITE, "library", "changelog.md"));
    rmSync(join(SITE, "public", "images"), { recursive: true, force: true });
    if (existsSync(join(LIB, "docs", "public", "images"))) cpSync(join(LIB, "docs", "public", "images"), join(SITE, "public", "images"), { recursive: true });
  },
  // (a live preview follows the firmware's docs/; a change to a CONTRIBUTING.md or contribute.md needs a restart)
  [join(FIRMWARE, "docs")]: contribute,
};
// The stable docs come from the releases, and a release's page can link to one that only the beta docs have yet (the
// Manager's guide to a firmware page that's in the firmware's beta). Such a link goes to that page in the beta docs:
// an HTML link, as it leaves this build (a Markdown one would be a dead link, or the router's).
const SECTIONS = ["firmware", "manager", "library", "protocol", "nam", "contribute"];
function linkToBeta() {
  if (CHANNEL !== "stable") return;
  const exists = (path: string) => existsSync(join(SITE, `${path}.md`)) || existsSync(join(SITE, path, "index.md"));
  const base = (process.env.SITE_BASE || "/").replace(/\/$/, "");
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith(".md")) {
        const md = readFileSync(p, "utf8");
        const out = md.replace(/\[([^\]]+)\]\(\/((?:firmware|manager|library|protocol|nam|contribute)\/[^)#\s]*)(#[^)\s]*)?\)/g, (all, text: string, path: string, hash = "") =>
          exists(path.replace(/\/$/, "") || path) || exists(join(path, "index"))
            ? all
            : `<a href="${base}/beta/${path}${hash}" target="_self">${text}</a> (beta)`,
        );
        if (out !== md) writeFileSync(p, out);
      }
    }
  };
  for (const d of SECTIONS) if (existsSync(join(SITE, d))) walk(join(SITE, d));
}

// (not for `vitepress preview`: it serves the built site as it is)
if (!process.argv.includes("preview")) {
  for (const sync of Object.values(syncs)) sync();
  linkToBeta();
}
// `vitepress dev`: copy a repository's pages again when they change, so the preview stays live
if (process.argv.includes("dev")) {
  for (const [dir, sync] of Object.entries(syncs)) {
    if (!existsSync(dir)) continue;
    let timer: NodeJS.Timeout | undefined;
    watch(dir, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => (sync(), linkToBeta()), 150);
    });
  }
}

function read(file: string, re: RegExp) {
  try {
    return readFileSync(file, "utf8").match(re)?.[1] ?? "?";
  } catch {
    return "?";
  }
}
const fwVersion = read(join(FIRMWARE, "firmware", "version.mk"), /^VERSION = (\S+)/m);
const appVersion = read(join(MANAGER, "Cargo.toml"), /^version = "([^"]+)"/m);

// The two sets of docs (sources.ts CHANNEL): CI says which releases each was built from; a local build is the
// checkouts' versions. The stable docs are at the site's root, the beta docs under beta/ of it.
const env = (name: string) => process.env[name]?.replace(/^v/, "") || null;
const versions = {
  stable: { firmware: env("SITE_FW_STABLE") ?? fwVersion, manager: env("SITE_MANAGER_STABLE") ?? appVersion },
  // the newest betas, when there are ones newer than the stable releases
  beta: { firmware: env("SITE_FW_BETA"), manager: env("SITE_MANAGER_BETA") },
};
const betaText = [versions.beta.firmware && `firmware ${versions.beta.firmware}`, versions.beta.manager && `Manager ${versions.beta.manager}`]
  .filter(Boolean)
  .join(", ");
// Links from one set of docs to the other: plain links (target), not the router's, as they're separate builds.
// VitePress puts the base in front of a link that starts with "/": "/../" from the beta docs is the site's root.
const stableRoot = CHANNEL === "beta" ? "/../" : "/";
const betaRoot = CHANNEL === "beta" ? "/" : "/beta/";
const libVersion = read(join(LIB, "Cargo.toml"), /^version = "([^"]+)"/m);

const firmware: DefaultTheme.SidebarItem[] = [
  {
    text: "Get started",
    items: [
      { text: "Overview", link: "/firmware/" },
      { text: "Install", link: "/firmware/install" },
    ],
  },
  {
    text: "Playing",
    items: [
      { text: "The controls", link: "/firmware/controls" },
      { text: "The Home screen", link: "/firmware/home" },
      { text: "Presets and scenes", link: "/firmware/presets-and-scenes" },
      { text: "Footswitch modes and lights", link: "/firmware/footswitches" },
      { text: "The blocks", link: "/firmware/blocks" },
      { text: "Tuner, Looper and Drums", link: "/firmware/tuner-looper-drums" },
    ],
  },
  {
    text: "Connecting",
    items: [
      { text: "MIDI, Bluetooth and USB audio", link: "/firmware/midi-bluetooth-usb" },
      { text: "Your own amp models and IRs", link: "/firmware/amp-models-and-irs" },
    ],
  },
  {
    text: "Reference",
    items: [
      { text: "Settings", link: "/firmware/settings" },
      { text: "DSP load and overloads", link: "/firmware/dsp-load" },
      ...(existsSync(join(FIRMWARE, "docs", "guide", "effect-modules.md")) ? [{ text: "Effect modules", link: "/firmware/effect-modules" }] : []),
      ...(existsSync(join(FIRMWARE, "docs", "guide", "faq.md")) ? [{ text: "FAQ and troubleshooting", link: "/firmware/faq" }] : []),
      ...(existsSync(join(FIRMWARE, "firmware", "sdk", "README.md")) ? [{ text: "Writing effects (SDK)", link: "/firmware/sdk" }] : []),
      ...(fwChangelog ? [{ text: "Changelog", link: "/firmware/changelog" }] : []),
      { text: "Releases", link: `${GH}/open-stomp-firmware/releases`, target: "_blank" },
    ],
  },
];

// a Manager page that its stable release may not have yet: listed only when the checkout has it
const mgrPages = (pages: [string, string][]): DefaultTheme.SidebarItem[] =>
  pages.filter(([file]) => existsSync(join(MANAGER, "docs", `${file}.md`))).map(([file, text]) => ({ text, link: `/manager/${file}` }));

const manager: DefaultTheme.SidebarItem[] = [
  {
    text: "Get started",
    items: [
      { text: "Overview", link: "/manager/" },
      { text: "Install", link: "/manager/install" },
      { text: "Connect your pedal", link: "/manager/connect" },
    ],
  },
  {
    text: "Using the app",
    items: [
      { text: "Presets", link: "/manager/presets" },
      { text: "Signal chain and effects", link: "/manager/signal-chain" },
      { text: "NAM models and IRs", link: "/manager/nam-and-irs" },
      { text: "Tuner, looper and drums", link: "/manager/tuner-looper-drums" },
      ...mgrPages([["passthrough", "Passthrough"]]),
      { text: "Backup and restore", link: "/manager/backup" },
      { text: existsSync(join(MANAGER, "docs", "open-stomp-pedal.md")) ? "Settings" : "Pedal settings", link: "/manager/settings" },
      { text: "Activity log", link: "/manager/activity-log" },
      { text: "Updates", link: "/manager/updates" },
      { text: "Themes", link: "/manager/themes" },
    ],
  },
  {
    text: "Help",
    items: [{ text: "Troubleshooting", link: "/manager/troubleshooting" }, ...mgrPages([["faq", "FAQ"]])],
  },
  {
    text: "Develop the app",
    items: [
      { text: "Building", link: "/manager/building" },
      { text: "Releasing", link: "/manager/releasing" },
      { text: "Architecture", link: "/manager/architecture" },
    ],
  },
  { text: "Changelog", link: "/manager/changelog" },
];
// a page the Manager adds later (Open Stomp firmware support) shows up without a change here
if (existsSync(join(MANAGER, "docs", "open-stomp.md")))
  (manager[1].items as DefaultTheme.SidebarItem[]).splice(0, 0, { text: "Open Stomp firmware", link: "/manager/open-stomp" });
// the Open Stomp firmware's pages in the Manager (Manager docs PR #43)
const osPages = mgrPages([
  ["install-firmware", "Install the firmware"],
  ["open-stomp-sound", "Sound and presets"],
  ["open-stomp-models", "Models, IRs and modules"],
  ["open-stomp-pedal", "Pedal settings, screen and status"],
]);
if (osPages.length) manager.splice(2, 0, { text: "Open Stomp firmware", items: osPages });

// pages that a repository's stable release may not have yet (contribute())
const hasFw = (file: string) => existsSync(join(FIRMWARE, file));
const contributeBar: DefaultTheme.SidebarItem[] = [
  { text: "Overview", link: "/contribute/" },
  {
    text: "Firmware",
    items: [
      ...(hasFw("CONTRIBUTING.md") ? [{ text: "Contributing", link: "/contribute/firmware" }] : []),
      ...(hasFw("docs/dev/architecture.md") ? [{ text: "Architecture", link: "/contribute/firmware-architecture" }] : []),
      ...(hasFw("firmware/sdk/README.md") ? [{ text: "Writing effects (SDK)", link: "/firmware/sdk" }] : []),
      { text: "Versions and releases", link: "/contribute/firmware-versions" },
    ],
  },
  {
    text: "Manager",
    items: [
      { text: "Contributing", link: "/contribute/manager" },
      { text: "Building", link: "/manager/building" },
      { text: "Architecture", link: "/manager/architecture" },
      { text: "Releasing", link: "/manager/releasing" },
    ],
  },
  {
    text: "Library",
    items: [
      { text: "Contributing", link: "/contribute/library" },
      { text: "Protocol", link: "/protocol/" },
    ],
  },
  { text: "Website", items: [{ text: "Building the site", link: "/contribute/site" }] },
];

const library: DefaultTheme.SidebarItem[] = [
  {
    text: "Get started",
    items: [
      { text: "Overview", link: "/library/" },
      { text: "Rust quick start", link: "/library/rust" },
      { text: "Python quick start", link: "/library/python" },
    ],
  },
  {
    text: "Guides",
    items: [
      { text: "Connecting to the pedal", link: "/library/connecting" },
      { text: "Reading pedal state", link: "/library/state" },
      { text: "Live edits", link: "/library/live-edits" },
      { text: "Presets and settings", link: "/library/presets" },
      { text: "User AMP and IR slots", link: "/library/uploads" },
      { text: "Converting NAM models and IRs", link: "/library/nam" },
      { text: "Your own MIDI transport", link: "/library/transport" },
      { text: "Replaying captures", link: "/library/replay" },
    ],
  },
  {
    text: "Reference",
    items: [
      { text: "Feature flags", link: "/library/features" },
      { text: "Rust API (rustdoc)", link: "https://open-stomp.dev/api/open_stomp/", target: "_blank" },
      { text: "Python API", link: "/library/python-api" },
      { text: "Changelog", link: "/library/changelog" },
    ],
  },
];

const protocol: DefaultTheme.SidebarItem[] = [
  {
    text: "Basics",
    items: [
      { text: "Overview", link: "/protocol/" },
      { text: "MIDI CC reference", link: "/protocol/midi-cc" },
      { text: "SysEx framing", link: "/protocol/sysex" },
      { text: "Commands", link: "/protocol/commands" },
    ],
  },
  {
    text: "Data",
    items: [
      { text: "Preset record", link: "/protocol/preset" },
      { text: "Other records", link: "/protocol/records" },
      { text: "NAM and IR uploads", link: "/protocol/uploads" },
    ],
  },
  {
    text: "Reverse engineering",
    items: [
      { text: "Capturing traffic", link: "/protocol/capturing" },
      { text: "Static analysis", link: "/protocol/static-analysis" },
      { text: "Open questions", link: "/protocol/open-questions" },
    ],
  },
];

export default defineConfig<DefaultTheme.Config & { appVersion: string; fwVersion: string; channel: string; stableRoot: string; betaText: string }>({
  title: "Open Stomp",
  description:
    "Open firmware and tools for the SORAN Dual Stomp Lite, Dual Stomp and Tiny Stomp: the Open Stomp firmware, Open Stomp Manager, the open-stomp library and the pedal's protocol.",
  // "/" on open-stomp.dev; CI sets SITE_BASE for a preview under a path (jackmechem.github.io/open-stomp-site/)
  base: process.env.SITE_BASE || "/",
  // CI builds the beta docs into the stable docs' beta/ folder
  outDir: process.env.SITE_OUT || undefined,
  cleanUrls: true,
  lastUpdated: true,
  // (CI checks the three repositories out into sources/; contribute.md is copied to contribute/index.md)
  srcExclude: ["README.md", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md", "SECURITY.md", "contribute.md", "node_modules/**", "sources/**"],
  // the firmware guide's pictures of the screen are styled by this class (custom.css)
  transformPageData(page) {
    if (page.relativePath.startsWith("firmware/")) page.frontmatter.pageClass = "firmware-guide";
  },
  vite: {
    // the re-amp comparison's data is read from open-stomp-lib's tools/pedalsim/reamp_compare
    resolve: { alias: { "@lib": LIB } },
    server: { fs: { allow: [SITE, LIB] } },
  },
  head: [["link", { rel: "icon", href: `${process.env.SITE_BASE || "/"}logo.png` }]],
  themeConfig: {
    appVersion,
    fwVersion,
    channel: CHANNEL,
    // the beta banner's link to the same page in the stable docs (theme/BetaBanner.vue)
    stableRoot: (process.env.SITE_BASE || "/").replace(/beta\/$/, ""),
    betaText,
    logo: "/logo.png",
    nav: [
      { text: "Firmware", link: "/firmware/", activeMatch: "^/firmware/" },
      { text: "Manager", link: "/manager/", activeMatch: "^/manager/" },
      { text: "Library", link: "/library/", activeMatch: "^/library/" },
      { text: "Protocol", link: "/protocol/", activeMatch: "^/protocol/" },
      { text: "NAM & IR", link: "/nam/", activeMatch: "^/nam/" },
      { text: "Compatibility", link: "/compatibility" },
      {
        text: "Changelog",
        activeMatch: "/changelog$",
        items: [
          ...(fwChangelog ? [{ text: "Firmware", link: "/firmware/changelog" }] : [{ text: "Firmware (releases)", link: `${GH}/open-stomp-firmware/releases` }]),
          { text: "Manager", link: "/manager/changelog" },
          { text: "Library", link: "/library/changelog" },
        ],
      },
      { text: "Download", link: "/download" },
      { text: "Contribute", link: "/contribute/", activeMatch: "^/contribute/" },
      {
        text: CHANNEL === "beta" ? "Beta" : "Stable",
        items: [
          {
            text: "Docs",
            items: [
              {
                text: `Stable: firmware ${versions.stable.firmware}, Manager ${versions.stable.manager}`,
                link: stableRoot,
                target: "_self",
                activeMatch: CHANNEL === "stable" ? "^/" : "^$never",
              },
              {
                text: `Beta: ${betaText || "the newest, in development"}`,
                link: betaRoot,
                target: "_self",
                activeMatch: CHANNEL === "beta" ? "^/" : "^$never",
              },
            ],
          },
          {
            text: "Versions",
            items: [
              { text: `Open Stomp firmware ${fwVersion}`, link: fwChangelog ? "/firmware/changelog" : `${GH}/open-stomp-firmware/releases` },
              { text: `Open Stomp Manager ${appVersion}`, link: "/manager/changelog" },
              { text: `open-stomp library ${libVersion}`, link: "/library/changelog" },
            ],
          },
        ],
      },
    ],
    sidebar: { "/firmware/": firmware, "/manager/": manager, "/library/": library, "/protocol/": protocol, "/contribute/": contributeBar },
    socialLinks: [{ icon: "github", link: GH }],
    search: { provider: "local" },
    outline: { level: [2, 3] },
    editLink: {
      // runs in the browser too, so no outside variables
      pattern: ({ filePath }) => {
        const gh = "https://github.com/JackMechem";
        if (filePath === "firmware/index.md") return `${gh}/open-stomp-firmware/edit/main/docs/guide/README.md`;
        if (filePath.startsWith("firmware/")) return `${gh}/open-stomp-firmware/edit/main/docs/guide/${filePath.slice(9)}`;
        if (filePath === "manager/changelog.md") return `${gh}/open-stomp-manager/edit/main/CHANGELOG.md`;
        if (filePath.startsWith("manager/")) return `${gh}/open-stomp-manager/edit/main/docs/${filePath.slice(8)}`;
        if (filePath === "library/changelog.md") return `${gh}/open-stomp-lib/edit/main/CHANGELOG.md`;
        if (/^(library|protocol|nam)\//.test(filePath)) return `${gh}/open-stomp-lib/edit/main/docs/${filePath}`;
        const contribute: Record<string, string> = {
          "contribute/index.md": "open-stomp-site/edit/main/contribute.md",
          "contribute/firmware.md": "open-stomp-firmware/edit/main/CONTRIBUTING.md",
          "contribute/firmware-architecture.md": "open-stomp-firmware/edit/main/docs/dev/architecture.md",
          "contribute/firmware-versions.md": "open-stomp-firmware/edit/main/docs/VERSIONING.md",
          "contribute/manager.md": "open-stomp-manager/edit/main/CONTRIBUTING.md",
          "contribute/library.md": "open-stomp-lib/edit/main/CONTRIBUTING.md",
          "contribute/site.md": "open-stomp-site/edit/main/README.md",
        };
        if (contribute[filePath]) return `${gh}/${contribute[filePath]}`;
        return `${gh}/open-stomp-site/edit/main/${filePath}`;
      },
      text: "Edit this page on GitHub",
    },
    footer: {
      message: "Open Stomp firmware: GPL-3.0. Open Stomp Manager and the library: MIT or Apache-2.0. Not affiliated with SORAN.",
    },
  },
});
