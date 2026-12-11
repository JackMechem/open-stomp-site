---
title: Download
---

<script setup>
import { data } from "./releases.data";
const fw = data.firmware;
const m = data.manager;
const needs = fw.minManager ? ` ${fw.minManager} or newer` : "";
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

- **Nix:** `nix run github:JackMechem/open-stomp-manager/stable`
- First-run steps for each system: [Install](/manager/install). All files and older versions: the
  <a :href="m.page">release page</a>.

## Open Stomp firmware {{ fw.version }}

<div class="downloads">
  <a :href="fw.url"><b>{{ fw.file }}</b><span>Every model: Dual Stomp Lite, Dual Stomp, Tiny Stomp</span></a>
</div>

- **You don't need to download it by hand:** Open Stomp Manager{{ needs }} downloads the newest release when you open **Install**, and installs it after backing up your pedal
  and checking the file. Read [Install](/firmware/install) first, risks included.
- <span v-if="fw.build">Build {{ fw.build }}, built</span><span v-else>Built</span> from its tagged commit by GitHub
  Actions. <span v-if="fw.sha256">SHA-256: <code class="sha">{{ fw.sha256 }}</code></span>
- Release notes and older versions: the <a :href="fw.page">release page</a>. Source:
  [open-stomp-firmware](https://github.com/JackMechem/open-stomp-firmware).

## The library

For your own tools: [Rust quick start](/library/rust) · [Python quick start](/library/python).
