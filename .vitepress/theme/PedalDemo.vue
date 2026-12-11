<script lang="ts">
// The pedal in the browser: Open Stomp's firmware itself (its main(), UI and presets), built for WebAssembly from the
// firmware repository (firmware/sim, `sim/build.sh`), on stand-ins for the hardware. Everything here goes through the
// pedal's pins: a button held down pulls its GPIO input low and the firmware's own debounce, holds and double presses
// read it; the knob's encoder steps its two pins; the lights are the outputs it drives. Files in public/demo:
// pedal.js + pedal.wasm (the build) and demo-flash.bin (the flash: the user guide's presets, made-up model names).
//
// One firmware at a time: it keeps running (paused) when the page is left, and carries on when it is opened again.
// Choosing another pedal ends it (sim_quit) and starts the build again as that model: the firmware reads its model
// from the flash ("BOOT JME=n" at 0x10000, expr.h model_read) and sets its pins to match, as on the hardware.
export type Model = "full" | "lite" | "tiny";
const JME: Record<Model, string> = { full: "1", lite: "2", tiny: "3" };
let pedal: any = null, pedalModel = "";
let starting: Promise<any> | null = null, startingModel = "";

async function startPedal(base: string, model: Model) {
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
  M.HEAPU8[flash + 0x10009] = JME[model].charCodeAt(0);              // "BOOT JME=n": the model
  if (model === "tiny") M._sim_enc(1, 21, 17);                       // the Tiny's knob: GPIO1_21 (A), GPIO1_17 (B)
  for (const p of Object.values(PINS[model])) M._sim_pin(p[0], p[1], 0); // every button released
  M._sim_start();
  M.callMain([]);
  pedal = M;
  pedalModel = model;
  return M;
}
async function pedalFor(base: string, model: Model) {
  if (pedal && pedalModel === model) return pedal;
  if (starting && startingModel === model) return starting;
  if (starting) await starting.catch(() => {});                      // (another model still starting: it ends below)
  if (pedal && pedalModel === model) return pedal;
  if (pedal) { pedal._sim_quit(); pedal = null; pedalModel = ""; }
  startingModel = model;
  starting = startPedal(base, model).finally(() => { starting = null; });
  return starting;
}

// [GPIO port, bit] of each input (firmware/apps/v7-ui/main.c, include/rt.h, expr.h; the Tiny: main.c tiny_setup)
const DUAL: Record<string, [number, number]> = {
  fsl: [1, 20], fsr: [1, 19], edit: [2, 24], home: [2, 2], sys: [3, 26], save: [2, 1], geq: [2, 0],
  gate: [2, 31], od: [2, 22], amp: [2, 25], cab: [2, 21], eq: [1, 18], mod: [1, 22], dly: [1, 16], rev: [2, 30],
};
const PINS: Record<Model, Record<string, [number, number]>> = {
  full: { ...DUAL, toe: [1, 15] },
  lite: DUAL,
  tiny: { fsl: [1, 14], fsr: [1, 19], edit: [1, 20] },
};
// the master knob's ADC input
const MASTER_CH: Record<Model, number> = { full: 1, lite: 1, tiny: 12 };
export const MODELS: { id: Model; name: string }[] = [
  { id: "full", name: "Dual Stomp" }, { id: "lite", name: "Dual Stomp Lite" }, { id: "tiny", name: "Tiny Stomp" },
];
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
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

const W = 900, H = 460, BODY = 600, TINY_W = 480, TINY_H = 410;
const model = ref<Model>("full");
const dual = computed(() => model.value !== "tiny");
const wrap = ref<HTMLElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const scale = ref(1);
const compact = ref(false); // narrow: the full Dual Stomp without its expression pedal drawn (a slider below instead)
const stageW = computed(() => (model.value === "tiny" ? TINY_W : model.value === "lite" || compact.value ? BODY : W));
const stageH = computed(() => (model.value === "tiny" ? TINY_H : H));
const offset = ref(0);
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
  const p = PINS[model.value][id];
  if (pedal && p) pedal._sim_pin(p[0], p[1], low ? 1 : 0);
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

// ---- the knobs: turned by going round them (the cap follows the pointer), or by the wheel or the arrow keys --------
// The pointer's angle about the knob's centre: 0 at the top, clockwise. (Close to the centre the angle jumps about,
// so moves there don't count.)
function angleAt(k: { cx: number; cy: number }, e: PointerEvent) {
  const dx = e.clientX - k.cx, dy = e.clientY - k.cy;
  return Math.hypot(dx, dy) < 8 * scale.value ? null : (Math.atan2(dx, -dy) * 180) / Math.PI;
}
const swing = (a: number, b: number) => ((b - a + 540) % 360) - 180;   // b - a, the short way round
function grab(e: PointerEvent) {
  const r = (e.currentTarget as Element).getBoundingClientRect(), k = { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  return { id: e.pointerId, ...k, x: e.clientX, y: e.clientY, a: angleAt(k, e) };
}

// The edit knob: one step per 15 degrees, as its detents. A press is the knob let go without moving (a tap), or held
// still: after HOLD_START it goes down and stays down until let go (the firmware's own hold time counts from there).
// Once it has moved it only turns; once it is down it only presses.
const STEP = 15, STILL = 4, HOLD_START = 400;
let knob: (ReturnType<typeof grab> & { acc: number; turned: boolean; timer: any }) | null = null;
function turn(n: number) {
  if (!n || !pedal) return;
  pedal._sim_turn(n);
  editAngle.value += n * STEP;
}
function knobDown(e: PointerEvent) {
  e.preventDefault();
  capture(e);
  knob = { ...grab(e), acc: 0, turned: false, timer: null };
  knob.timer = setTimeout(() => knob && !knob.turned && pin("edit", true), HOLD_START);
}
function knobMove(e: PointerEvent) {
  if (!knob || e.pointerId !== knob.id || down.value.edit) return;
  if (!knob.turned && Math.hypot(e.clientX - knob.x, e.clientY - knob.y) < STILL) return;
  if (!knob.turned) { knob.turned = true; clearTimeout(knob.timer); }
  const a = angleAt(knob, e);
  if (a === null) return;
  if (knob.a !== null) knob.acc += swing(knob.a, a);
  knob.a = a;
  const steps = Math.trunc(knob.acc / STEP + Math.sign(knob.acc) * 1e-6);   // (90 degrees: 6 steps, not 5.99)
  if (steps) { knob.acc -= steps * STEP; turn(steps); }
}
function knobUp(e: PointerEvent) {
  if (!knob || e.pointerId !== knob.id) return;
  clearTimeout(knob.timer);
  if (down.value.edit) pin("edit", false);
  else if (!knob.turned && e.type === "pointerup") { pin("edit", true); setTimeout(() => pin("edit", false), 60); } // a tap
  knob = null;
}
// the wheel: a mouse's notch (a big delta) one step; a touchpad's small deltas add up to one
let wheelAcc = 0, wheelAt = 0;
function wheelSteps(e: WheelEvent, size = 40) {
  e.preventDefault();
  const d = -(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY), now = performance.now();
  if (now - wheelAt > 250) wheelAcc = 0;
  wheelAt = now;
  if (Math.abs(d) >= size) { wheelAcc = 0; return Math.sign(d); }
  wheelAcc += d;
  const n = Math.trunc(wheelAcc / size);
  wheelAcc -= n * size;
  return n;
}
function knobWheel(e: WheelEvent) { turn(wheelSteps(e)); }

// ---- the master knob and the expression pedal: ADC readings -------------------------------------------------------
// The master knob turns through 270 degrees (min at -135, max at +135), the cap following the pointer.
function setMaster(v: number) {
  master.value = Math.min(1, Math.max(0, v));
  pedal?._sim_adc(MASTER_CH[model.value], Math.round(master.value * 4095));
}
let mdrag: ReturnType<typeof grab> | null = null;
function masterDown(e: PointerEvent) {
  e.preventDefault();
  capture(e);
  mdrag = grab(e);
}
function masterMove(e: PointerEvent) {
  if (!mdrag || e.pointerId !== mdrag.id) return;
  const a = angleAt(mdrag, e);
  if (a === null) return;
  if (mdrag.a !== null) setMaster(master.value + swing(mdrag.a, a) / 270);
  mdrag.a = a;
}
function masterWheel(e: WheelEvent) { setMaster(master.value + wheelSteps(e) * 0.04); }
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
const has = (id: string) => !!PINS[model.value][id];
function keyDown(e: KeyboardEvent) {
  if (!ours(e) || state.value !== "running") return;
  const k = keyName(e), pk = PAIR_KEYS[k], id = KEYS[k], full = model.value === "full";
  if (pk && has(pk.a)) { if (!e.repeat) pair(pk, true); }
  else if (id && has(id)) { if (!e.repeat) pin(id, true); }
  else if (k === "arrowright") turn(1);
  else if (k === "arrowleft") turn(-1);
  else if (k === "arrowdown" && full) setExp(expPos.value + 0.1);        // the expression pedal: toe down
  else if (k === "arrowup" && full) setExp(expPos.value - 0.1);          // heel down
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
  if (!dual.value || (M._sim_lit_ticks && M._sim_lit_ticks() < 24)) return;   // (the Tiny: no lights)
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

// the scale: the Dual Stomps' parts at the same size as the full one's (to the page's width); the Tiny a little larger;
// on a narrow screen, each to the width
function fit() {
  const w = wrap.value?.clientWidth ?? W;
  compact.value = w < 640;
  const fill = w / stageW.value;
  scale.value = compact.value ? Math.min(fill, 1.5) : Math.min(fill, (w / W) * (model.value === "tiny" ? 1.2 : 1));
  offset.value = (w - stageW.value * scale.value) / 2;
}

// ---- the model: chosen above the pedal, kept for the next visit -----------------------------------------------------
async function boot() {
  const want = model.value;
  state.value = "loading";
  try {
    const M = await pedalFor(withBase("/"), want);
    if (model.value !== want) return;                                  // (another chosen meanwhile)
    M._sim_pause(0);
    setMaster(master.value);
    setExp(expPos.value);
    state.value = "running";
  } catch (err: any) {
    if (model.value !== want) return;
    state.value = "failed";
    failure.value = String(err?.message ?? err);
  }
}
function choose(m: Model) {
  if (m === model.value) return;
  for (const id of Object.keys(down.value)) release(id);
  down.value = {};
  modLit.value = MODS.map(() => 0);
  fsCol.value = ["transparent", "transparent"];
  model.value = m;
  try { localStorage.setItem("pedal-demo-model", m); } catch { /* (private mode) */ }
  fit();
  canvas.value?.getContext("2d")?.clearRect(0, 0, 320, 240);
  boot();
}

onMounted(() => {
  try {
    const m = localStorage.getItem("pedal-demo-model") as Model | null;
    if (m && m in JME) model.value = m;
  } catch { /* (private mode) */ }
  fit();
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  ro = new ResizeObserver(fit);
  if (wrap.value) ro.observe(wrap.value);
  raf = requestAnimationFrame(frame);
  boot();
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
    <div class="pd-models" role="radiogroup" aria-label="Which pedal">
      <button v-for="m in MODELS" :key="m.id" role="radio" :aria-checked="model === m.id" :class="{ on: model === m.id }"
              @click="choose(m.id)">{{ m.name }}</button>
    </div>
    <div class="pd-fit" :style="{ height: (stageH * scale) + 'px' }">
      <div ref="stage" class="pd-stage"
           :style="{ width: stageW + 'px', height: stageH + 'px', left: offset + 'px', transform: `scale(${scale})` }"
           aria-label="The pedal: its knobs, buttons and footswitches. Each has its key written on it.">
        <div v-if="dual" class="pd-body">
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
               @wheel="masterWheel">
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

        <!-- the Tiny Stomp: two knobs (volume, edit) either side of the screen, two footswitches -->
        <div v-else class="pd-body pd-tiny">
          <div class="pd-panel" />
          <div class="pd-tiny-screen">
            <canvas ref="canvas" width="320" height="240" class="pd-screen" />
            <div v-if="state !== 'running'" class="pd-screen-msg">
              <span v-if="state === 'loading'">Starting the pedal…</span>
              <span v-else>The pedal didn't start in this browser.<br /><small>{{ failure }}</small></span>
            </div>
          </div>
          <div class="pd-knob pd-master pd-knob-sm" style="left: 76px; top: 128px"
               @pointerdown="masterDown" @pointermove="masterMove" @pointerup="mdrag = null" @pointercancel="mdrag = null"
               @wheel="masterWheel">
            <div class="pd-knob-cap" :style="{ transform: `rotate(${-135 + 270 * master}deg)` }"><i /></div>
          </div>
          <svg class="pd-icon" style="left: 76px; top: 184px" viewBox="0 0 24 24" aria-label="Volume">
            <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
            <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          <div class="pd-keys pd-keys-dark" style="left: 76px; top: 206px"><kbd>-</kbd><kbd>=</kbd></div>
          <div class="pd-knob pd-edit pd-knob-sm" :class="{ down: down.edit }" style="left: 404px; top: 128px"
               @pointerdown="knobDown" @pointermove="knobMove" @pointerup="knobUp" @pointercancel="knobUp" @wheel="knobWheel">
            <div class="pd-knob-cap" :style="{ transform: `rotate(${editAngle}deg)` }" />
          </div>
          <svg class="pd-icon" style="left: 404px; top: 184px" viewBox="0 0 24 24" aria-label="Edit">
            <path d="M5 19l1.2-4.6L15.6 5a1.4 1.4 0 0 1 2 0l1.4 1.4a1.4 1.4 0 0 1 0 2L9.6 17.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
            <path d="M13.5 7l3.5 3.5" stroke="currentColor" stroke-width="1.8" />
          </svg>
          <div class="pd-keys pd-keys-dark" style="left: 404px; top: 206px"><kbd>&larr;</kbd><kbd>&rarr;</kbd><kbd>Enter</kbd></div>

          <template v-for="(f, i) in ['fsl', 'fsr']" :key="f">
            <button class="pd-btn pd-tiny-fs" :class="{ down: down[f], right: i }" :style="{ left: (i ? 354 : 126) + 'px', top: '338px' }"
                    :aria-label="i ? 'Right footswitch' : 'Left footswitch'" @pointerdown="press(f, $event)"
                    @pointerup="release(f)" @pointercancel="release(f)" @contextmenu.prevent>
              <svg viewBox="0 0 48 30"><path d="M38 5v9a6 6 0 0 1-6 6H10m7-7-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
              <span class="pd-cap">{{ i ? 'X' : 'Z' }}</span>
            </button>
          </template>
          <button class="pd-tiny-both" :class="{ down: down.fsl && down.fsr }" aria-label="Both footswitches (a hold: the tuner)"
                  @pointerdown="both(true, $event)" @pointerup="both(false)" @pointercancel="both(false)" @contextmenu.prevent>
            <span>PRESS BOTH <kbd>C</kbd></span>
          </button>
        </div>

        <!-- the expression pedal -->
        <div v-if="model === 'full' && !compact" class="pd-exp" @pointerdown="expDown" @pointermove="expMove" @pointerup="expUp" @pointercancel="expUp">
          <div class="pd-exp-pad" :style="{ '--tilt': expPos }" />
          <div class="pd-exp-pos"><i :style="{ top: (expPos * 100) + '%' }" /></div>
          <div class="pd-keys pd-exp-keys"><kbd>&uarr;</kbd><kbd>&darr;</kbd><span>PEDAL</span><kbd>T</kbd><span>TOE SWITCH</span></div>
        </div>
      </div>
    </div>
    <label v-if="model === 'full' && compact" class="pd-exp-slider">
      Expression pedal (heel – toe)
      <input type="range" min="0" max="1" step="0.01" :value="expPos" @input="setExp(+($event.target as HTMLInputElement).value)" />
      <button @pointerdown="pin('toe', true)" @pointerup="pin('toe', false)" @pointercancel="pin('toe', false)">Toe switch</button>
    </label>
  </div>
</template>

<style scoped>
.pd-wrap { width: 100%; margin: 8px 0 24px; user-select: none; -webkit-user-select: none; }
.pd-fit { position: relative; }
.pd-stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; outline: none; touch-action: none; }
.pd-models { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 0 0 18px; }
.pd-models button {
  padding: 6px 14px; border-radius: 20px; font-size: 14px; font-weight: 500; color: var(--vp-c-text-2);
  border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); transition: border-color 0.15s, color 0.15s;
}
.pd-models button:hover { color: var(--vp-c-text-1); border-color: var(--vp-c-gray-1); }
.pd-models button.on { color: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); }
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
  position: absolute; inset: 12px; background: #000; border-radius: 3px; display: flex; align-items: center; justify-content: center; text-align: center;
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
/* the Tiny Stomp */
.pd-tiny {
  width: 480px; height: 410px; border-radius: 40px;
  background: linear-gradient(170deg, #f6f7f8 0%, #e3e6e9 55%, #d2d6da 100%);
  box-shadow: inset 0 2px 0 #fff, inset 0 -4px 8px rgba(0, 0, 0, 0.12), 0 18px 40px rgba(0, 0, 0, 0.35);
}
.pd-panel {
  position: absolute; left: 18px; top: 18px; width: 444px; height: 234px; border-radius: 28px;
  background: linear-gradient(165deg, #202327, #0b0c0e 70%); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 2px 3px rgba(0, 0, 0, 0.3);
}
.pd-tiny-screen {
  position: absolute; left: 124px; top: 44px; width: 232px; height: 174px; border-radius: 6px; background: #000;
  box-shadow: 0 0 0 3px #2b2e33;
}
.pd-tiny-screen .pd-screen { left: 0; top: 0; width: 232px; height: 174px; }
.pd-tiny-screen .pd-screen-msg { inset: 0; font-size: 13px; padding: 10px; }
.pd-knob-sm { width: 66px; height: 66px; }
.pd-knob-sm .pd-knob-cap { box-shadow: 0 4px 10px rgba(0, 0, 0, 0.7), inset 0 0 0 6px #202326, inset 0 0 0 7px #3a3e44; }
.pd-knob-sm .pd-knob-cap i { top: 7px; height: 16px; }
.pd-icon { position: absolute; width: 24px; height: 24px; transform: translate(-50%, -50%); color: #e9ecef; pointer-events: none; }
.pd-keys.pd-keys-dark kbd { color: #c9ced4; background: rgba(255, 255, 255, 0.1); border-color: rgba(255, 255, 255, 0.18); }
.pd-tiny-fs {
  width: 212px; height: 104px; border-radius: 24px; color: #a4aab0; display: flex; align-items: center; justify-content: center;
  background: linear-gradient(#eceef0, #d3d7db);
  box-shadow: 0 4px 0 #a9aeb4, 0 7px 12px rgba(0, 0, 0, 0.28), inset 0 1px 0 #fff, inset 0 -2px 4px rgba(0, 0, 0, 0.06);
}
.pd-tiny-fs.down { box-shadow: 0 1px 0 #a9aeb4, 0 2px 4px rgba(0, 0, 0, 0.2), inset 0 2px 5px rgba(0, 0, 0, 0.12); }
.pd-tiny-fs svg { width: 56px; height: 36px; }
.pd-tiny-fs.right svg { transform: scaleX(-1); }
.pd-tiny-fs .pd-cap { bottom: 9px; font-size: 10px; color: rgba(40, 46, 52, 0.4); }
.pd-tiny-both {
  position: absolute; left: 240px; top: 269px; transform: translate(-50%, -50%); padding: 3px 10px; border-radius: 12px;
  border: 0; background: none; cursor: pointer;
}
.pd-tiny-both:hover { background: rgba(0, 0, 0, 0.05); }
.pd-tiny-both.down { background: rgba(0, 0, 0, 0.1); }
.pd-tiny-both span { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; font: 700 10px/1 var(--vp-font-family-base); letter-spacing: 0.1em; color: #4a5058; }
.pd-tiny-both kbd {
  display: inline-block; min-width: 14px; padding: 2px 4px 1px; border-radius: 3px; text-align: center;
  font: 600 8.5px/1 var(--vp-font-family-mono); letter-spacing: 0; color: #4a5058;
  background: rgba(255, 255, 255, 0.55); border: 1px solid rgba(0, 0, 0, 0.16); border-bottom-width: 2px;
}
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
@media (hover: none) and (pointer: coarse) { .pd-cap, .pd-keys, .pd-pair kbd, .pd-tuner kbd, .pd-tiny-both kbd { display: none; } }
.pd-exp-slider { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; margin-top: 12px; font-size: 14px; color: var(--vp-c-text-2); }
.pd-exp-slider input { flex: 1; min-width: 140px; }
.pd-exp-slider button { padding: 4px 12px; border-radius: 6px; background: var(--vp-c-default-soft); font-size: 13px; }
</style>
