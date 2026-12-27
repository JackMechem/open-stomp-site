---
layout: home
title: Open Stomp

hero:
  name: Open Stomp
  text: Your SORAN pedal, opened up
  tagline: Custom firmware for the Dual Stomp Lite, Dual Stomp and Tiny Stomp, with NAM amps, a free effects chain, scenes, a looper and drums. And a desktop editor that works with or without it. Free and open source.
  image:
    src: /screens/home.png
    alt: A free chain on the pedal's screen, with two drives and two delays
  actions:
    - theme: brand
      text: Install the firmware
      link: /firmware/install
    - theme: brand
      text: Open the Web Manager
      link: https://open-stomp.dev/app/
      target: _self
    - theme: alt
      text: Try it in your browser
      link: /demo
    - theme: alt
      text: User guide
      link: /firmware/
    - theme: alt
      text: Download
      link: /download
    - theme: alt
      text: Join the Discord
      link: https://discord.gg/PRADes59ZH

features:
  - icon: 🎛️
    title: Open Stomp firmware
    details: NAM amps and IR cabs (two of each in a free chain), 10 drives, 9 modulations, 5 delays, 5 reverbs and a wah, in a free chain of up to 12 blocks, and more effects to install from the effects library. Four scenes per preset, a looper, a tuner, a drum machine, MIDI and USB audio.
    link: /firmware/
    linkText: User guide
  - icon: 💻
    title: Open Stomp Manager
    details: The desktop app for Linux, macOS and Windows. Edits every preset and setting, imports NAM models and IRs, and backs up the pedal, on SORAN's firmware or on Open Stomp. It also installs Open Stomp, if you want it.
    link: /manager/
    linkText: Manager guide
  - icon: 🔊
    title: NAM and IR imports
    details: "On SORAN's firmware: any WaveNet .nam model (the usual kind) and any cab IR, converted by fitting the pedal's filters to the original instead of copying the official app's shortcut."
    link: /nam/
    linkText: See the results
  - icon: 🦀
    title: For developers
    details: The pedal's protocol as a Rust crate with Python bindings, every MIDI and SysEx message documented, and the firmware's source.
    link: /library/
    linkText: Library docs
---

<script setup>
import { data } from "./releases.data";
const fw = data.firmware;
</script>

## Build your own chain

With Open Stomp a preset doesn't have to be the usual row of eight blocks. Give it a **free chain**: start from nothing and add up to 12 blocks, in any order. Put two drives into the amp, an EQ after the cab,
a delay before the reverb and another after it, or just an amp and a cab. Or split it into two rows that play side
by side, two amps included. Add, move and remove blocks from the
pedal itself, with the knob, as you play.

<div class="screens">
  <a href="./firmware/home#building-a-free-chain"><img src="/screens/add-block-list.png" alt="Adding a block to a free chain"><span>Add a block where you want it</span></a>
  <a href="./firmware/home#building-a-free-chain"><img src="/screens/home-moving.png" alt="Moving the Amp along the chain"><span>Hold the knob to move it along the chain</span></a>
  <a href="./firmware/home#free-and-fixed-chains"><img src="/screens/home-fixed.png" alt="A fixed chain: the Wah and the eight blocks"><span>Or keep the classic fixed chain, per preset</span></a>
</div>

## On the pedal's screen

Every page of the pedal, redrawn: the chain at a glance, a page per block, and big, clear tools.

<div class="screens">
  <a href="./firmware/home#the-performance-home"><img src="/screens/home-performance.png" alt="The Performance Home"><span>The preset big enough to read from the floor</span></a>
  <a href="./firmware/home"><img src="/screens/home-free-6.png" alt="A free chain of six blocks"><span>The chain at a glance: fewer blocks, bigger tiles</span></a>
  <a href="./firmware/blocks"><img src="/screens/eq-parametric.png" alt="The parametric EQ"><span>A page per block, with the EQ's curve</span></a>
  <a href="./firmware/presets-and-scenes"><img src="/screens/home-scene-3.png" alt="Scene 3 on Home"><span>Four scenes per preset, no gap</span></a>
  <a href="./firmware/tuner-looper-drums"><img src="/screens/tuner.png" alt="The tuner"><span>A tuner on both footswitches</span></a>
  <a href="./firmware/tuner-looper-drums#looper"><img src="/screens/looper-playing.png" alt="The looper"><span>A looper, before or after the effects</span></a>
  <a href="./firmware/tuner-looper-drums#drums"><img src="/screens/drums.png" alt="The drum machine"><span>A drum machine with 15 patterns</span></a>
</div>

These are drawn by the firmware's own screen code, so they are what your pedal shows. Eight themes:
[see them all](/firmware/settings#appearance).

## Get started

<div class="steps">
  <div class="step">
    <span class="num">1</span>
    <b>Get Open Stomp Manager</b>
    <span>For Linux, macOS and Windows. <a href="./download">Download</a></span>
  </div>
  <div class="step">
    <span class="num">2</span>
    <b>Install the firmware</b>
    <span>The Manager backs up your pedal, checks the file, and installs it. <a href="./firmware/install">How</a></span>
  </div>
  <div class="step">
    <span class="num">3</span>
    <b>Play</b>
    <span>Load your NAM models and IRs, and learn the controls. <a href="./firmware/">User guide</a></span>
  </div>
</div>

::: tip Just want an editor?
You don't need the Open Stomp firmware to use Open Stomp Manager. It edits a pedal on SORAN's own firmware too:
presets, every knob, the signal chain, NAM and IR imports and backups. [Get the Manager](./download), connect the
pedal, and play. See [what it does](/manager/).
:::

Questions, or want to share a tone? Join the [Open Stomp Discord](https://discord.gg/PRADes59ZH).

The newest stable firmware is **Open Stomp {{ fw.version }}**. The way back to SORAN's firmware is always open: see
[Going back to stock](/firmware/install#going-back-to-stock).

## Supported pedals

<div class="pedals">
  <div class="pedal">
    <span class="badge ok">Firmware and Manager</span>
    <b>Dual Stomp Lite</b>
    <span class="brand">SORAN</span>
  </div>
  <div class="pedal">
    <span class="badge ok">Firmware and Manager</span>
    <b>Dual Stomp</b>
    <span class="brand">SORAN · with its expression pedal</span>
  </div>
  <div class="pedal">
    <span class="badge ok">Firmware and Manager</span>
    <b>Tiny Stomp</b>
    <span class="brand">SORAN · its buttons on the screen</span>
  </div>
  <div class="pedal">
    <span class="badge ok">Firmware and Manager</span>
    <b>ME-100</b>
    <span class="brand">LEKATO · reported working by a user</span>
  </div>
  <div class="pedal">
    <span class="badge ok">Firmware and Manager</span>
    <b>ME-05</b>
    <span class="brand">LEKATO · reported working by a user</span>
  </div>
  <div class="pedal">
    <span class="badge ok">Firmware and Manager</span>
    <b>Pipe Tones</b>
    <span class="brand">Strich · tested by users</span>
  </div>
  <div class="pedal">
    <span class="badge ok">Firmware and Manager</span>
    <b>Master Tone</b>
    <span class="brand">Strich · tested by users</span>
  </div>
</div>

[Details, and how to report your pedal →](/compatibility)

## NAM and IR imports on SORAN's firmware

::: info For pedals on SORAN's firmware
This section is about importing into a pedal that still runs SORAN's firmware, with Open Stomp Manager. There the
pedal can't run a NAM model itself: the Manager converts each model and IR to fit the pedal's own amp and cab blocks.
The **Open Stomp firmware** doesn't need any of this. It runs a model's A2-Lite version as NAM's own code does, and
plays IRs of up to 85 ms ([Amp models and IRs](/firmware/amp-models-and-irs)).
:::

A bass DI played through a pedal on SORAN's firmware, compared with the original NAM model and IR run in software:

<img class="graph light-only" src="/images/nam-reamp-difference.png" alt="Difference from the original model and IR by frequency: open-stomp stays within about 2 dB above 150 Hz, the official app's conversion is up to 16 dB too dark">
<img class="graph dark-only" src="/images/nam-reamp-difference-dark.png" alt="Difference from the original model and IR by frequency: open-stomp stays within about 2 dB above 150 Hz, the official app's conversion is up to 16 dB too dark">

- **2.1 dB** from the original model and IR, against **9.4 dB** for the official app's conversion.
- **Closer in 91%** of a 3-minute recording.
- **Cab IRs** keep their whole tone in the 8 ms SORAN's firmware plays, instead of being cut off.

[See every chart and the full results →](/nam/)
