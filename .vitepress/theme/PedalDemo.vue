<script lang="ts">
// The pedal in the browser: Open Stomp's firmware itself (its main(), UI and presets), built for WebAssembly from the
// firmware repository (firmware/sim, `sim/build.sh`), on stand-ins for the hardware. Everything here goes through the
// pedal's pins: a button held down pulls its GPIO input low and the firmware's own debounce, holds and double presses
// read it; the knob's encoder steps its two pins; the lights are the outputs it drives. Files in public/demo:
// pedal.js + pedal.wasm (the build) and demo-flash.bin (the flash: the user guide's presets, made-up model names).
//
// One firmware per page load: it keeps running (paused) when the page is left, and carries on when it is opened again.
let pedal: any = null;
let starting: Promise<any> | null = null;

async function startPedal(base: string) {
  // demo.json names the files' version (firmware sim/publish.sh): every file is loaded with it, so a browser's cache
  // never mixes an older build with a newer one
  const v = (await (await fetch(`${base}demo/demo.json`, { cache: "no-cache" })).json()).files;
  const { default: create } = await import(/* @vite-ignore */ `${base}demo/pedal.js?v=${v}`);
  const M = await create({ locateFile: (f: string) => `${base}demo/${f}?v=${v}` });
  const gz = await (await fetch(`${base}demo/demo-flash.bin?v=${v}`)).arrayBuffer();
  const raw = new Uint8Array(
    await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
  );
  const flash = M._sim_flash();
  for (let i = 4; i + 4100 <= raw.length; i += 4100) {
    const off = raw[i] | (raw[i + 1] << 8) | (raw[i + 2] << 16) | (raw[i + 3] << 24);
    M.HEAPU8.set(raw.subarray(i + 4, i + 4100), flash + off);
  }
  for (const p of Object.values(PINS)) M._sim_pin(p[0], p[1], 0); // every button released
  M._sim_start();
  M.callMain([]);
  pedal = M;
  return M;
}

// [GPIO port, bit] of each input on the full Dual Stomp (firmware/apps/v7-ui/main.c, include/rt.h, expr.h)
const PINS: Record<string, [number, number]> = {
  fsl: [1, 20], fsr: [1, 19], edit: [2, 24], home: [2, 2], sys: [3, 26], save: [2, 1], geq: [2, 0],
  gate: [2, 31], od: [2, 22], amp: [2, 25], cab: [2, 21], eq: [1, 18], mod: [1, 22], dly: [1, 16], rev: [2, 30],
  toe: [1, 15],
};
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { withBase } from "vitepress";

// the module buttons: name, label, x (stage units), light [port, bit, lit when high]
const MODS = [
  ["gate", "GATE", [2, 26, 0]], ["od", "OD/FX", [2, 23, 0]], ["amp", "AMP", [1, 21, 0]], ["cab", "CAB", [2, 27, 0]],
  ["eq", "EQ", [3, 17, 0]], ["mod", "MOD", [1, 17, 0]], ["dly", "DEL", [1, 11, 0]], ["rev", "REV", [2, 14, 1]],
].map(([id, label, light], i) => ({ id: id as string, label: label as string, x: 58 + i * 70, light: light as number[] }));
const SMALL = [["geq", "G-EQ", "Q"], ["sys", "SYS", "W"], ["save", "SAVE", "E"], ["home", "HOME", "R"]].map(([id, label, key], i) => ({
  id, label, key, x: 386 + i * 48,
}));
// the printed pairs over the module buttons: x between the two buttons
const PAIRS = [{ label: "LOOP", key: "L", a: "eq", b: "mod", x: 373 }, { label: "DRUM", key: "D", a: "dly", b: "rev", x: 513 }];
// the footswitch lights: blue (channel A) and yellow (B), active high (lights.h)
const FS = [
  { id: "fsl", x: 136, blue: [2, 7], yellow: [2, 4] },
  { id: "fsr", x: 410, blue: [2, 9], yellow: [2, 11] },
];

const W = 900, H = 460, BODY = 600;
const wrap = ref<HTMLElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const scale = ref(1);
const compact = ref(false); // narrow: no expression pedal drawn (a slider below instead)
const state = ref<"loading" | "running" | "failed">("loading");
const failure = ref("");
const editAngle = ref(0);
const master = ref(0.76);
const expPos = ref(1);
const down = ref<Record<string, boolean>>({});
const modLit = ref<number[]>(MODS.map(() => 0));
const fsCol = ref<string[]>(["transparent", "transparent"]);
const fsGlow = ref<number[]>([0, 0]);

let raf = 0, ro: ResizeObserver | null = null;

function capture(e: PointerEvent) {   // (the moves and the release come here, wherever the pointer goes)
  try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* not a live pointer */ }
}
function pin(id: string, low: boolean) {
  down.value = { ...down.value, [id]: low };
  if (pedal) pedal._sim_pin(PINS[id][0], PINS[id][1], low ? 1 : 0);
}

// ---- buttons: held while the pointer (or key) is down; several at once on a touch screen ---------------------------
function press(id: string, e: PointerEvent) {
  e.preventDefault();
  capture(e);
  pin(id, true);
}
function release(id: string) {
  if (down.value[id]) pin(id, false);
}
// two buttons at once (a mouse has one pointer): the TUNER line (both footswitches), LOOP (EQ + MOD), DRUM (DEL + REV)
function pair(p: { a: string; b: string }, on: boolean, e?: PointerEvent) {
  if (e) { e.preventDefault(); capture(e); }
  if (on) { pin(p.a, true); pin(p.b, true); } else { release(p.a); release(p.b); }
}
const FEET = { a: "fsl", b: "fsr" };
const both = (on: boolean, e?: PointerEvent) => pair(FEET, on, e);

// ---- the edit knob: drag (or wheel, or arrow keys) to turn it, tap or hold to press it ------------------------------
let knob: { id: number; x: number; y: number; acc: number; turned: boolean; t: number; timer: any } | null = null;
function turn(n: number) {
  if (!n || !pedal) return;
  pedal._sim_turn(n);
  editAngle.value += n * 15;
}
function knobDown(e: PointerEvent) {
  e.preventDefault();
  capture(e);
  knob = { id: e.pointerId, x: e.clientX, y: e.clientY, acc: 0, turned: false, t: performance.now(), timer: null };
  knob.timer = setTimeout(() => knob && !knob.turned && pin("edit", true), 140); // still: a press (held: a hold)
}
function knobMove(e: PointerEvent) {
  if (!knob || e.pointerId !== knob.id) return;
  const d = (e.clientX - knob.x) - (e.clientY - knob.y); // right or up: clockwise
  knob.x = e.clientX; knob.y = e.clientY;
  if (down.value.edit) return;
  knob.acc += d / scale.value;
  const steps = Math.trunc(knob.acc / 14);
  if (steps) { knob.turned = true; knob.acc -= steps * 14; turn(steps); }
}
function knobUp(e: PointerEvent) {
  if (!knob || e.pointerId !== knob.id) return;
  clearTimeout(knob.timer);
  if (down.value.edit) pin("edit", false);
  else if (!knob.turned) { pin("edit", true); setTimeout(() => pin("edit", false), 60); } // a quick tap
  knob = null;
}
function knobWheel(e: WheelEvent) {
  e.preventDefault();
  turn(e.deltaY < 0 ? 1 : -1);
}

// ---- the master knob and the expression pedal: ADC readings -------------------------------------------------------
function setMaster(v: number) {
  master.value = Math.min(1, Math.max(0, v));
  pedal?._sim_adc(1, Math.round(master.value * 4095));
}
let mdrag: { id: number; y: number; x: number } | null = null;
function masterDown(e: PointerEvent) {
  e.preventDefault();
  capture(e);
  mdrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
}
function masterMove(e: PointerEvent) {
  if (!mdrag || e.pointerId !== mdrag.id) return;
  setMaster(master.value + ((e.clientX - mdrag.x) - (e.clientY - mdrag.y)) / scale.value / 160);
  mdrag.x = e.clientX; mdrag.y = e.clientY;
}
function setExp(v: number) {
  expPos.value = Math.min(1, Math.max(0, v));
  pedal?._sim_adc(3, Math.round(960 + expPos.value * (3376 - 960)));   // heel .. toe (the firmware's calibration)
}
let edrag: { id: number; y: number; moved: boolean } | null = null;
function expDown(e: PointerEvent) {
  e.preventDefault();
  capture(e);
  edrag = { id: e.pointerId, y: e.clientY, moved: false };
}
function expMove(e: PointerEvent) {
  if (!edrag || e.pointerId !== edrag.id) return;
  const d = (e.clientY - edrag.y) / scale.value;              // down: toe down
  if (Math.abs(d) > 3) edrag.moved = true;
  if (edrag.moved) { setExp(expPos.value + d / 300); edrag.y = e.clientY; }
}
function expUp(e: PointerEvent) {
  if (!edrag || e.pointerId !== edrag.id) return;
  if (!edrag.moved) { pin("toe", true); setTimeout(() => pin("toe", false), 80); } // a tap: its toe switch
  edrag = null;
}

// ---- keys: the whole pedal from the keyboard, anywhere on the page (not while typing, or with Ctrl / Cmd / Alt) ------
// The labels drawn on the pedal (hidden on touch screens) say which key is which.
const KEYS: Record<string, string> = {
  enter: "edit", q: "geq", w: "sys", e: "save", r: "home", escape: "home", z: "fsl", x: "fsr", t: "toe",
  "1": "gate", "2": "od", "3": "amp", "4": "cab", "5": "eq", "6": "mod", "7": "dly", "8": "rev",
};
const PAIR_KEYS: Record<string, { a: string; b: string }> = { c: FEET, l: PAIRS[0], d: PAIRS[1] };
const keyName = (e: KeyboardEvent) => e.key.toLowerCase();
function ours(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const t = e.target as HTMLElement | null;
  return !(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
}
function keyDown(e: KeyboardEvent) {
  if (!ours(e) || state.value !== "running") return;
  const k = keyName(e), pk = PAIR_KEYS[k], id = KEYS[k];
  if (pk) { if (!e.repeat) pair(pk, true); }
  else if (id) { if (!e.repeat) pin(id, true); }
  else if (k === "arrowright") turn(1);
  else if (k === "arrowleft") turn(-1);
  else if (k === "arrowdown") setExp(expPos.value + 0.1);                // the expression pedal: toe down
  else if (k === "arrowup") setExp(expPos.value - 0.1);                  // heel down
  else if (k === "=" || k === "+") setMaster(master.value + 0.05);
  else if (k === "-") setMaster(master.value - 0.05);
  else return;
  e.preventDefault();
}
function keyUp(e: KeyboardEvent) {
  const k = keyName(e), pk = PAIR_KEYS[k], id = KEYS[k];
  if (pk) pair(pk, false);
  else if (id) release(id);
}

// ---- drawing: the framebuffer, and the lights from the outputs' share of the last frame's ticks -------------------
function frame() {
  raf = requestAnimationFrame(frame);
  const M = pedal;
  if (!M || !canvas.value) return;
  const ctx = canvas.value.getContext("2d")!;
  const img = (frame as any).img ??= ctx.createImageData(320, 240);
  const fb = M._sim_fb() >> 1, h = M.HEAPU16, d = img.data;
  for (let i = 0, j = 0; i < 76800; i++, j += 4) {
    const v = h[fb + i];
    d[j] = ((v >> 8) & 0xf8) | (v >> 13); d[j + 1] = ((v >> 3) & 0xfc) | ((v >> 9) & 3); d[j + 2] = ((v << 3) & 0xf8) | ((v >> 2) & 7); d[j + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // the lights: each output's share of the ticks since the last reading, once there are 3 of the lights' PWM cycles
  // (8 ticks each, lights.h) to average over; until then, as they were (the firmware runs in bursts between sleeps)
  if (M._sim_lit_ticks && M._sim_lit_ticks() < 24) return;
  const lit = (p: number[]) => M._sim_lit(p[0], p[1]) / 1000;
  modLit.value = MODS.map((m) => (m.light[2] ? lit(m.light) : 1 - lit(m.light)));
  fsCol.value = FS.map((f, i) => {
    const b = lit(f.blue), y = lit(f.yellow), a = Math.max(b, y);
    fsGlow.value[i] = a;
    if (!a) return "transparent";
    const r = Math.min(255, 255 * y + 70 * b), g = Math.min(255, 196 * y + 150 * b), bl = Math.min(255, 30 * y + 255 * b);
    return `rgb(${r | 0},${g | 0},${bl | 0})`;
  });
  M._sim_lit_reset();
}

function fit() {
  const w = wrap.value?.clientWidth ?? W;
  compact.value = w < 640;
  scale.value = w / (compact.value ? BODY : W);
}

onMounted(async () => {
  fit();
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  ro = new ResizeObserver(fit);
  if (wrap.value) ro.observe(wrap.value);
  raf = requestAnimationFrame(frame);
  try {
    if (!pedal) await (starting ??= startPedal(withBase("/")));
    pedal._sim_pause(0);
    setMaster(master.value);
    setExp(expPos.value);
    state.value = "running";
  } catch (err: any) {
    state.value = "failed";
    failure.value = String(err?.message ?? err);
  }
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", keyDown);
  window.removeEventListener("keyup", keyUp);
  cancelAnimationFrame(raf);
  ro?.disconnect();
  for (const id of Object.keys(down.value)) release(id);
  pedal?._sim_pause(1);
});
</script>

<template>
  <div ref="wrap" class="pd-wrap">
    <div class="pd-fit" :style="{ height: (H * scale) + 'px' }">
      <div ref="stage" class="pd-stage" :style="{ width: (compact ? BODY : W) + 'px', transform: `scale(${scale})` }"
           aria-label="The pedal: its knob, buttons and footswitches. Each has its key written on it."
          >
        <div class="pd-body">
          <!-- the screen -->
          <div class="pd-bezel">
            <canvas ref="canvas" width="320" height="240" class="pd-screen" />
            <div v-if="state !== 'running'" class="pd-screen-msg">
              <span v-if="state === 'loading'">Starting the pedal…</span>
              <span v-else>The pedal didn't start in this browser.<br /><small>{{ failure }}</small></span>
            </div>
          </div>

          <!-- the knobs -->
          <div class="pd-knob pd-edit" :class="{ down: down.edit }" style="left: 430px; top: 92px"
               @pointerdown="knobDown" @pointermove="knobMove" @pointerup="knobUp" @pointercancel="knobUp" @wheel="knobWheel">
            <div class="pd-knob-cap" :style="{ transform: `rotate(${editAngle}deg)` }" />
          </div>
          <div class="pd-label" style="left: 430px; top: 146px">EDIT</div>
          <div class="pd-keys" style="left: 430px; top: 161px"><kbd>&larr;</kbd><kbd>&rarr;</kbd><kbd>Enter</kbd></div>
          <div class="pd-knob pd-master" style="left: 540px; top: 92px"
               @pointerdown="masterDown" @pointermove="masterMove" @pointerup="mdrag = null" @pointercancel="mdrag = null"
               @wheel.prevent="setMaster(master + ($event.deltaY < 0 ? 0.04 : -0.04))">
            <div class="pd-knob-cap" :style="{ transform: `rotate(${-135 + 270 * master}deg)` }"><i /></div>
          </div>
          <div class="pd-label" style="left: 540px; top: 146px">MASTER</div>
          <div class="pd-keys" style="left: 540px; top: 161px"><kbd>-</kbd><kbd>=</kbd></div>

          <!-- G-EQ, SYS, SAVE, HOME -->
          <template v-for="b in SMALL" :key="b.id">
            <div class="pd-label" :style="{ left: b.x + 'px', top: '190px' }">{{ b.label }}</div>
            <button class="pd-btn pd-small" :class="{ down: down[b.id] }" :style="{ left: b.x + 'px', top: '214px' }"
                    :aria-label="b.label" @pointerdown="press(b.id, $event)" @pointerup="release(b.id)"
                    @pointercancel="release(b.id)" @contextmenu.prevent><span class="pd-cap">{{ b.key }}</span></button>
          </template>

          <!-- LOOP (EQ + MOD) and DRUM (DEL + REV): pressing the pair at once -->
          <button v-for="p in PAIRS" :key="p.label" class="pd-pair" :class="{ down: down[p.a] && down[p.b] }"
                  :style="{ left: p.x + 'px' }" :aria-label="`${p.label}: ${p.a} and ${p.b} together`"
                  @pointerdown="pair(p, true, $event)" @pointerup="pair(p, false)" @pointercancel="pair(p, false)"
                  @contextmenu.prevent><span>{{ p.label }} <kbd>{{ p.key }}</kbd></span></button>

          <!-- the module buttons -->
          <template v-for="(m, i) in MODS" :key="m.id">
            <button class="pd-btn pd-mod" :class="{ down: down[m.id] }" :style="{ left: m.x + 'px', top: '300px' }"
                    :aria-label="m.label" @pointerdown="press(m.id, $event)" @pointerup="release(m.id)"
                    @pointercancel="release(m.id)" @contextmenu.prevent>
              <i class="pd-led" :style="{ opacity: modLit[i] }" /><span class="pd-cap">{{ i + 1 }}</span>
            </button>
            <div class="pd-label" :style="{ left: m.x + 'px', top: '332px' }">{{ m.label }}</div>
          </template>

          <!-- the footswitches -->
          <template v-for="(f, i) in FS" :key="f.id">
            <div class="pd-ring" :style="{ left: f.x + 'px', top: '404px', '--ring': fsCol[i], '--glow': fsGlow[i] }" />
            <button class="pd-btn pd-fs" :class="{ down: down[f.id] }" :style="{ left: f.x + 'px', top: '404px' }"
                    :aria-label="i ? 'Right footswitch' : 'Left footswitch'" @pointerdown="press(f.id, $event)"
                    @pointerup="release(f.id)" @pointercancel="release(f.id)" @contextmenu.prevent><span class="pd-cap">{{ i ? 'X' : 'Z' }}</span></button>
          </template>
          <button class="pd-tuner" :class="{ down: down.fsl && down.fsr }" aria-label="Both footswitches (a hold: the tuner)"
                  @pointerdown="both(true, $event)" @pointerup="both(false)" @pointercancel="both(false)" @contextmenu.prevent>
            <span>PRESS BOTH <kbd>C</kbd></span>
          </button>
        </div>

        <!-- the expression pedal -->
        <div v-if="!compact" class="pd-exp" @pointerdown="expDown" @pointermove="expMove" @pointerup="expUp" @pointercancel="expUp">
          <div class="pd-exp-pad" :style="{ '--tilt': expPos }" />
          <div class="pd-exp-pos"><i :style="{ top: (expPos * 100) + '%' }" /></div>
          <div class="pd-keys pd-exp-keys"><kbd>&uarr;</kbd><kbd>&darr;</kbd><span>PEDAL</span><kbd>T</kbd><span>TOE SWITCH</span></div>
        </div>
      </div>
    </div>
    <label v-if="compact" class="pd-exp-slider">
      Expression pedal (heel – toe)
      <input type="range" min="0" max="1" step="0.01" :value="expPos" @input="setExp(+($event.target as HTMLInputElement).value)" />
      <button @pointerdown="pin('toe', true)" @pointerup="pin('toe', false)" @pointercancel="pin('toe', false)">Toe switch</button>
    </label>
  </div>
</template>

<style scoped>
.pd-wrap { width: 100%; margin: 8px 0 24px; user-select: none; -webkit-user-select: none; }
.pd-fit { position: relative; }
.pd-stage { position: absolute; left: 0; top: 0; height: 460px; transform-origin: 0 0; outline: none; touch-action: none; }
.pd-stage:focus-visible .pd-body { box-shadow: 0 0 0 3px var(--vp-c-brand-1), 0 18px 40px rgba(0, 0, 0, 0.35); }
.pd-body {
  position: absolute; left: 0; top: 0; width: 600px; height: 460px; border-radius: 22px;
  background:
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.05) 0 1px, rgba(0, 0, 0, 0.025) 1px 3px),
    linear-gradient(170deg, #e4e6e8 0%, #c9cdd1 55%, #b9bdc2 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.7), inset 0 -3px 6px rgba(0, 0, 0, 0.18), 0 18px 40px rgba(0, 0, 0, 0.35);
}
.pd-bezel {
  position: absolute; left: 24px; top: 22px; width: 312px; height: 240px; border-radius: 14px;
  background: linear-gradient(160deg, #23262b, #0d0f12); box-shadow: inset 0 0 0 2px #050608, 0 2px 3px rgba(0, 0, 0, 0.35);
}
.pd-screen { position: absolute; left: 12px; top: 12px; width: 288px; height: 216px; border-radius: 3px; background: #000; }
.pd-screen-msg {
  position: absolute; inset: 12px; display: flex; align-items: center; justify-content: center; text-align: center;
  color: #9aa3ad; font-size: 15px; line-height: 1.4; padding: 16px;
}
.pd-label {
  position: absolute; transform: translateX(-50%); font: 700 10.5px/1 var(--vp-font-family-base); letter-spacing: 0.08em;
  color: #3b4148; white-space: nowrap; pointer-events: none;
}
.pd-btn { position: absolute; transform: translate(-50%, -50%); border: 0; padding: 0; cursor: pointer; }
.pd-small {
  width: 28px; height: 22px; border-radius: 5px; background: linear-gradient(#3a3e44, #24272b);
  box-shadow: 0 2px 0 #121417, 0 3px 4px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.12);
}
.pd-mod {
  width: 44px; height: 40px; border-radius: 8px; background: linear-gradient(#383c42, #212428);
  box-shadow: 0 3px 0 #101215, 0 4px 6px rgba(0, 0, 0, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.12);
}
.pd-btn.down { transform: translate(-50%, calc(-50% + 2px)); box-shadow: 0 1px 0 #101215, inset 0 1px 3px rgba(0, 0, 0, 0.5); }
.pd-led {
  position: absolute; inset: 7px 10px 14px; border-radius: 4px; pointer-events: none;
  background: radial-gradient(ellipse at center, #e9ffb0 0%, #9cf24a 45%, rgba(120, 230, 50, 0.2) 100%);
  box-shadow: 0 0 10px 3px rgba(150, 255, 80, 0.55);
}
.pd-pair {
  position: absolute; top: 262px; width: 70px; height: 9px; transform: translateX(-50%); padding: 0; background: none;
  border: 1.5px solid #59606a; border-bottom: 0; border-radius: 3px 3px 0 0; cursor: pointer;
}
.pd-pair span {
  position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%); font: 700 9.5px/1 var(--vp-font-family-base);
  letter-spacing: 0.08em; color: #3b4148;
}
.pd-pair::before { content: ""; position: absolute; inset: -22px -8px -6px; border-radius: 8px; }
.pd-pair:hover::before { background: rgba(0, 0, 0, 0.05); }
.pd-pair.down::before { background: rgba(0, 0, 0, 0.1); }
.pd-knob { position: absolute; width: 74px; height: 74px; transform: translate(-50%, -50%); cursor: grab; touch-action: none; }
.pd-knob-cap {
  position: absolute; inset: 0; border-radius: 50%;
  background:
    radial-gradient(circle at 38% 32%, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0) 45%),
    repeating-conic-gradient(#1b1d20 0 4deg, #2c2f34 4deg 8deg);
  box-shadow: 0 5px 10px rgba(0, 0, 0, 0.45), inset 0 0 0 7px #202326, inset 0 0 0 8px #34383d;
}
.pd-knob-cap i { position: absolute; left: 50%; top: 9px; width: 3px; height: 20px; margin-left: -1.5px; border-radius: 2px; background: #f2f4f5; }
.pd-edit.down .pd-knob-cap { box-shadow: 0 2px 4px rgba(0, 0, 0, 0.45), inset 0 0 0 7px #202326, inset 0 0 0 8px #34383d; transform-origin: center; }
.pd-ring {
  position: absolute; width: 92px; height: 92px; transform: translate(-50%, -50%); border-radius: 50%;
  background: #2a2d31; box-shadow: inset 0 0 0 6px var(--ring), 0 0 calc(22px * var(--glow)) calc(4px * var(--glow)) var(--ring);
}
.pd-fs {
  width: 66px; height: 66px; border-radius: 50%;
  background: radial-gradient(circle at 40% 35%, #ffffff 0%, #d4d8dc 22%, #8d9399 60%, #c2c7cc 78%, #6f757b 100%);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.45), inset 0 0 0 9px rgba(0, 0, 0, 0.06);
}
.pd-fs.down { transform: translate(-50%, calc(-50% + 2px)) scale(0.97); }
.pd-tuner {
  position: absolute; left: 196px; width: 154px; top: 398px; height: 34px; display: flex; flex-direction: column;
  align-items: center; border: 0; border-top: 1.5px solid #59606a; border-radius: 0; padding: 10px 0 0; background: none;
  cursor: pointer;
}
.pd-tuner::before { content: ""; position: absolute; inset: -14px -6px -4px; border-radius: 8px; }
.pd-tuner:hover::before { background: rgba(0, 0, 0, 0.05); }
.pd-tuner.down::before { background: rgba(0, 0, 0, 0.1); }
.pd-tuner span { font: 700 10.5px/1 var(--vp-font-family-base); letter-spacing: 0.1em; color: #3b4148; }
.pd-exp { position: absolute; left: 604px; top: 14px; width: 290px; height: 432px; cursor: ns-resize; touch-action: none; }
.pd-exp::before {
  content: ""; position: absolute; inset: 0; border-radius: 16px; background: linear-gradient(170deg, #d3d6d9, #aeb2b7);
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.3), inset 0 2px 0 rgba(255, 255, 255, 0.6);
}
.pd-exp-pad {
  position: absolute; inset: 16px 18px 22px; border-radius: 14px 14px 18px 18px;
  background:
    linear-gradient(to bottom, rgba(0, 0, 0, calc(0.45 * var(--tilt))) 0%, rgba(0, 0, 0, 0) 45%, rgba(0, 0, 0, calc(0.45 * (1 - var(--tilt)))) 100%),
    repeating-linear-gradient(-38deg, transparent 0 16px, rgba(255, 255, 255, 0.07) 16px 18px, rgba(0, 0, 0, 0.55) 18px 20px, transparent 20px 34px),
    repeating-linear-gradient(52deg, transparent 0 60px, rgba(0, 0, 0, 0.35) 60px 62px, transparent 62px 120px),
    linear-gradient(170deg, #2b2f33, #16181b);
  box-shadow: inset 0 0 0 2px #0b0c0e, inset 0 3px 0 rgba(255, 255, 255, 0.06), 0 6px 14px rgba(0, 0, 0, 0.45);
  transform: perspective(900px) rotateX(calc(6deg - 12deg * var(--tilt)));
  transition: transform 0.05s linear;
}
.pd-exp-pad::after {
  content: ""; position: absolute; left: 50%; bottom: 14px; width: 70px; height: 6px; margin-left: -35px; border-radius: 3px;
  background: rgba(255, 255, 255, 0.08);
}
.pd-exp-pos { position: absolute; right: -2px; top: 40px; bottom: 40px; width: 6px; border-radius: 3px; background: rgba(0, 0, 0, 0.15); pointer-events: none; }
.pd-exp-pos i { position: absolute; left: -3px; width: 12px; height: 12px; margin-top: -6px; border-radius: 50%; background: var(--vp-c-brand-1); }
/* the keys: printed on the buttons' faces, or small keycaps beside a label (not on touch screens) */
.pd-cap {
  position: absolute; left: 0; right: 0; bottom: 3px; text-align: center; pointer-events: none;
  font: 600 8.5px/1 var(--vp-font-family-mono); color: rgba(255, 255, 255, 0.42);
}
.pd-small .pd-cap { bottom: auto; top: 50%; transform: translateY(-50%); }
.pd-fs .pd-cap { bottom: auto; top: 50%; transform: translateY(-50%); font-size: 13px; color: rgba(40, 46, 52, 0.45); }
.pd-keys { position: absolute; transform: translateX(-50%); display: flex; gap: 3px; pointer-events: none; white-space: nowrap; }
.pd-keys kbd, .pd-pair kbd, .pd-tuner kbd {
  display: inline-block; min-width: 14px; padding: 2px 4px 1px; border-radius: 3px; text-align: center;
  font: 600 8.5px/1 var(--vp-font-family-mono); letter-spacing: 0; color: #4a5058;
  background: rgba(255, 255, 255, 0.55); border: 1px solid rgba(0, 0, 0, 0.16); border-bottom-width: 2px;
}
.pd-pair span, .pd-tuner span { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.pd-exp-keys { left: 50%; bottom: 3px; align-items: center; gap: 4px; font: 700 9px/1 var(--vp-font-family-base); letter-spacing: 0.06em; color: #4a5058; }
.pd-exp-keys span { margin-right: 6px; }
@media (hover: none) and (pointer: coarse) { .pd-cap, .pd-keys, .pd-pair kbd, .pd-tuner kbd { display: none; } }
.pd-exp-slider { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; margin-top: 12px; font-size: 14px; color: var(--vp-c-text-2); }
.pd-exp-slider input { flex: 1; min-width: 140px; }
.pd-exp-slider button { padding: 4px 12px; border-radius: 6px; background: var(--vp-c-default-soft); font-size: 13px; }
</style>
