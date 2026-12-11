---
title: Try it
layout: page
---

<div class="demo-page">

<h1>Try Open Stomp in your browser</h1>

<p class="demo-lead">This is the Open Stomp firmware itself, the same code that runs on the pedal, built for a web page.
Pick a pedal, then load presets, build a free chain, switch scenes or open Settings, just as you would on it.</p>

<ClientOnly><PedalDemo /></ClientOnly>

<div class="demo-cards">
  <section class="demo-keys-card">
    <h2>Keyboard</h2>
    <table class="demo-keys">
      <tr><td><kbd>←</kbd> <kbd>→</kbd> <kbd>Enter</kbd></td><td>Turn and press the edit knob</td></tr>
      <tr><td><kbd>-</kbd> <kbd>=</kbd></td><td>Master volume</td></tr>
      <tr><td><kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd></td><td>Left, right, both footswitches</td></tr>
      <tr><td><kbd>1</kbd> … <kbd>8</kbd></td><td>Gate to Rev</td></tr>
      <tr><td><kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd></td><td>G-EQ, SYS, SAVE, HOME</td></tr>
      <tr><td><kbd>L</kbd> <kbd>D</kbd></td><td>LOOP, DRUM</td></tr>
      <tr><td><kbd>↑</kbd> <kbd>↓</kbd> <kbd>T</kbd></td><td>Expression pedal, toe switch</td></tr>
    </table>
    <p class="demo-small">Keys work anywhere on this page; hold one as long as you'd hold the button.</p>
  </section>
  <section>
    <h2>Mouse or touch</h2>
    <p>Turn a knob by dragging around it, or with the mouse wheel. Tap the edit knob to press it; hold it still to
    hold it (on Home, that picks up a block). Drag the expression pedal down for toe down, and tap it for its toe
    switch.</p>
  </section>
  <section>
    <h2>Two buttons at once</h2>
    <p><b>PRESS BOTH</b> presses both footswitches: tap it for the next footswitch mode, hold it for the tuner.
    <b>LOOP</b> presses EQ and MOD, <b>DRUM</b> presses DEL and REV. On a touch screen, two fingers work too.</p>
  </section>
  <section>
    <h2>Tiny Stomp</h2>
    <p>It has no buttons besides its footswitches, so the edit knob does the rest, as on the pedal: the menu is the
    three bars at the top left of Home, and holding the knob is Back. See
    <a href="/firmware/controls#tiny-stomp-knob-only">Tiny Stomp: knob only</a>.</p>
  </section>
</div>

<p class="demo-note">There's no sound here: the amp models, cabs and effects don't run in the browser, so the DSP load
is an estimate. The presets, models and IRs are the user guide's examples, and your changes are gone when you reload
the page.</p>

<div class="demo-actions">
  <a class="demo-btn brand" href="/firmware/install">Install the firmware</a>
  <a class="demo-btn" href="/firmware/">Read the user guide</a>
</div>

</div>
