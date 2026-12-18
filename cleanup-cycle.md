# The Cleanup Cycle

Open Stomp gets a cleanup pass every so often: no new features, just making the code we have clearer, smaller and
more stable. This page is the checklist, so each pass is done the same way, whoever does it. The first one ran on
2026-12-13; [what it changed](#past-cycles) is at the end.

The goals, in order:

1. **Stability on the pedal.** Nothing a cleanup changes may make the pedal less reliable. A bug found on the way is
   fixed, with a test.
2. **No more code space.** The pedal's app has a fixed amount of fast memory (ITCM), shared with the effect modules.
   At the end of a cycle the app (`v7-ui.bin`) and its resource area (`v7-ui-res.bin`) must be no bigger than when it
   started.
3. **Readable and modular code** that follows the project's conventions, as efficient as it was or more so.
4. **No new features.** A feature idea found on the way becomes an issue for later.

## Before you start

- Start from an up-to-date `main` in each repository and check that the tests pass there.
- **Firmware: record the baseline.** Build `main` into its own directory and note the sizes:

  ```sh
  cd firmware
  nix develop -c make -j16 OUT=build-base build-base/v7-ui.bin
  ls -l build-base/v7-ui.bin build-base/v7-ui-res.bin
  nix develop -c ../tests/run_all.sh build-base
  ```

  The build is reproducible: the same source gives the same bytes, so `cmp` against a release's build tells you
  whether a change touched the code at all.
- Look through the open issues first. Anything urgent (a crash, a hang, something users hit) is fixed before the
  cleanup starts.

## The order

One repository at a time: the **firmware**, then **the Manager**, then **the library**. Within one, one file at a
time, and within a file one function at a time.

## Three passes per file, then one for the codebase

### 1. Each function

For every function in the file, ask:

- Is this the best way to do it?
- Is it more complicated than it needs to be?
- Is there a more efficient way?
- Should it be split into smaller functions?
- Would an abstraction make it simpler?
- **Am I solving a real maintenance problem now, or guessing at future needs?** Only the first justifies a change.

Change what the answers call for. Keep each change small enough to review.

### 2. The whole file

When every function has been looked at, ask the same questions about the file as a whole, and about the code that
uses it: is the file's job clear, are things in the right file, do its callers work around something it should do
for them, is something done twice?

### 3. The whole codebase

After the last file of a repository, ask the questions once more for the repository as a whole: duplicated helpers,
modules that should be merged or split, conventions that drifted apart.

## For every change

- **An issue for every problem found**, then a branch and a pull request that refers to it (`Refs #N`). Issues are
  closed by the maintainer once the fix has been tested on a pedal, not by the pull request.
- **Tests stay green.** A fix comes with a test that fails without it. A refactor keeps every existing test passing
  without changing what the test expects.
- **Firmware DSP: prove it bit-exact.** Most DSP tests check properties (bounded, silent when off ...), not the exact
  samples, so they can miss a refactor that changes the sound slightly. For any change under `firmware/dsp/` that is
  meant to change nothing, run `nix develop -c ../tests/dsp_exact.sh main` from `firmware/`: it must print
  `IDENTICAL`. Mind the order of floating-point operations: `a * b / c` and `a * (b / c)` round differently.
- **Firmware: size check.** Build and compare `v7-ui.bin` and `v7-ui-res.bin` with the baseline. A fix may cost a few
  bytes; the cycle as a whole must end at or below the baseline.
- **Firmware: a pure move must be byte-identical.** When code only moves (a section into its own header, a step of a
  long function into a named function that the compiler inlines) or changes its spelling (a struct filled by field
  name instead of by position), the image should not change at all. `cmp` the new `v7-ui.bin` and `v7-ui-res.bin`
  with the previous build; if they differ, find out why before you go on.
- **Firmware UI: pixel-identical.** `python3 -I ../tools/guide_screens.py --check` (from `firmware/`, inside
  `nix develop`, after building `build/v7-ui.bin`) runs the firmware in the emulator and compares every guide picture.
  A UI refactor must leave all of them up to date.
- **A failed build must stop you.** A script that builds and then prints sizes or runs tests has to delete the old
  binaries first and stop when the build fails. Otherwise it reports the last good build's sizes and test results as
  if they were yours. This happened once in the first cycle and was caught only because the size didn't move.
- **Counts come from the arrays.** A number written by hand next to a table (how many rows a page has, how many types
  a block has) drifts when the table changes. Count it with `sizeof`, or add a `_Static_assert` that fails the build
  when they disagree.
- **Also build the other targets.** `ui/ui.c` and the app's headers are also built by `harness/ui_preview` and the
  browser demo (`sim/build.sh`, needs `nix shell nixpkgs#emscripten`). A change that breaks only those still breaks
  the docs site.
- **Manager: the checks.** `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace` and
  `pnpm build` in `app/` (type check and bundle). For a change to the interface, also try it in the running app
  against the emulated pedal: the firmware's `tools/pedal_pty.py` runs the firmware behind a serial port, and the
  Manager's `tools/dev/webdriver.py` drives the app (click, scroll, read values) on an off-screen display.
- **Library: the checks.** Clippy and the tests in all three feature sets (default, `--features ble`,
  `--no-default-features`), `cargo doc --no-deps`, and `cargo clippy -p open-stomp-python` for the Python bindings.
- **A check must not write into the source tree.** Type-check the Manager with `pnpm typecheck` or `pnpm build`
  (`tsc --noEmit`), never `tsc -b`: that writes a `.js` file beside every source file, Vite then loads those instead
  of the sources, and the app runs stale code. Before a commit, `git status --ignored` shows anything a tool left
  behind; stage files by name, not with `git add -A`.
- **Docs as you go, not at the end.** When you have understood a part well enough to change it, write down what it
  does and why it was built that way: the firmware's [features](/contribute/firmware-features) page, the Manager's
  [architecture](/manager/architecture). Do this in the same pull request as the change.
- **Hardware.** Anything that changes what runs on the pedal is tried on a pedal before a release. Ask the
  maintainer to flash a test build when a change needs it, and say which pedal.

## What a cleanup doesn't do

- Change behaviour users can see, unless it's a bug. A deliberate behaviour change gets a setting to switch back.
- Rename things across the USB protocol, the preset format or the module format. The Manager, saved presets and
  installed modules depend on them.
- Rewrite working code in a new style just for style. Readability is the reason, not taste.

## Past cycles

| Date | What it changed |
|---|---|
| 2026-12-13 | The first cycle. Firmware: about 2.5 KB less code, `main.c` split into feature headers, every DSP change bit-identical and every screen pixel-identical (firmware PR #44; left for next time: #47, the settings section of `main.c`). Manager: the Open Stomp worker split into parts, shared helpers for repeated code, the knobs' shared behaviour in `controls.ts` (Manager PR #60). Library: three repeated checks written once (library PR #19). Details in each changelog (firmware 1.2.0, Manager 0.13.0, library 0.8.0). |
