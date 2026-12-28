---
title: Download
---

<script setup>
import { data } from "./releases.data";
const fw = data.firmware;
const m = data.manager;
const needs = fw.minManager ? ` ${fw.minManager} or newer` : "";
const fwb = data.firmwareBeta;
const mb = data.managerBeta;
</script>

# Download

## Open Stomp Manager {{ m.version }}

The desktop app: it installs the firmware, edits presets and settings, imports NAM models and IRs, and backs up the
pedal.

<div class="downloads">
  <a :href="m.files.deb"><b>Linux</b><span>.deb · Debian, Ubuntu</span></a>
  <a :href="m.files.rpm"><b>Linux</b><span>.rpm · Fedora, openSUSE</span></a>
  <a :href="m.files.appimage"><b>Linux</b><span>AppImage · any distribution</span></a>
  <a :href="m.files.dmg"><b>macOS</b><span>.dmg · Apple Silicon and Intel</span></a>
  <a :href="m.files.exe"><b>Windows</b><span>Installer · .exe</span></a>
</div>

- **In your browser:** <a href="https://open-stomp.dev/app/" target="_self">open the web Manager</a> in Chrome, Edge or a recent Firefox, or in Chrome on an Android phone, with nothing to install. On an iPhone or iPad it needs a free app: [how to](/ios). It is new and still being tested, and installing firmware from it isn't recommended.
- **Nix:** `nix run github:JackMechem/open-stomp-manager/stable`
- Stuck, or something not working? Ask on the [Open Stomp Discord](https://discord.gg/PRADes59ZH).
- First-run steps for each system: [Install](/manager/install). All files and older versions: the
  <a :href="m.page">release page</a>.

## Open Stomp firmware {{ fw.version }}

<div class="downloads">
  <a :href="fw.url"><b>{{ fw.file }}</b><span>Every model: Dual Stomp Lite, Dual Stomp, Tiny Stomp</span></a>
</div>

- **You don't need to download it by hand:** Open Stomp Manager{{ needs }} downloads the newest release when you open **App Settings > Firmware**, and installs it after backing up your pedal
  and checking the file. Read [Install](/firmware/install) first, risks included.
- <span v-if="fw.build">Build {{ fw.build }}, built</span><span v-else>Built</span> from its tagged commit by GitHub
  Actions. <span v-if="fw.sha256">SHA-256: <code class="sha">{{ fw.sha256 }}</code></span>
- Release notes and older versions: the <a :href="fw.page">release page</a>. Source:
  [open-stomp-firmware](https://github.com/JackMechem/open-stomp-firmware).

<template v-if="fwb || mb">

## Betas

New features come out first as betas (pre-releases), for trying them early and reporting problems. They may have bugs.
Going back to the stable release keeps your presets, NAM models and IRs. What's in them: the
<a href="/beta/" target="_self">beta docs</a>.

<ul>
  <li v-if="mb">
    <b>Open Stomp Manager {{ mb.version }}</b>: <a :href="mb.page">release page</a>. Or in the Manager:
    <b>Settings &gt; About &gt; Updates &gt; Update Channel: Beta</b>, and it updates itself to each new beta (on Linux and Nix
    it says when one is out; Nix: <code>github:JackMechem/open-stomp-manager/unstable</code>).
  </li>
  <li v-if="fwb">
    <b>Open Stomp firmware {{ fwb.version }}</b><template v-if="fwb.build"> (build {{ fwb.build }})</template>:
    <a :href="fwb.url">{{ fwb.file }}</a>, <a :href="fwb.page">release page</a>. The Manager's <b>Install</b> page offers
    it beside the stable release<template v-if="fwb.recommendedManager">; it's made for Open Stomp Manager
    {{ fwb.recommendedManager }}</template>.
  </li>
</ul>

</template>

## The library

For your own tools: [Rust quick start](/library/rust) · [Python quick start](/library/python).
