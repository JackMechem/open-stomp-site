# Effects library

The Open Stomp firmware comes with its own drives, modulations, delays and reverbs, and anyone can write more. The
[Open Stomp effects library](https://github.com/JackMechem/open-stomp-effects) collects them: effects that don't come
with the firmware, written by anyone, built and checked by the library's CI and listened to before they're added. You
install them with one click from Open Stomp Manager.

A library effect is an [effect module](/firmware/effect-modules) like the built-in ones. Once it's installed, it's in
its block's **Type** list on the pedal and in the Manager, after the built-in types, and works like them: in presets,
in scenes and in a Free chain.

## Installing an effect

You need the Open Stomp firmware 1.1.0 or newer, Open Stomp Manager 0.12.1 or newer (these steps are for 0.13.0), and the USB cable (installing
doesn't work over Bluetooth).

1. Connect the pedal and open the Manager's **Modules** page.
2. The **Library** tab lists the library's effects that your pedal doesn't have yet, with what each does, its block,
   version, author, mono or stereo, its size and how much of the processor it takes.
3. Press **Install** next to the one you want. The Manager downloads it and checks it, then shows what it is (name,
   block, knobs and so on). Press **Install** to put it on the pedal.

Then pick it in its block's **Type** list. When the library has a newer version of an effect on your pedal, it's
listed with **Update to** and its version. **Delete from Pedal** takes an effect off the pedal again; presets that use it play
that block dry until you install it again.

Which effects the **Library** tab lists depends on its **Library channel**:

- **Follow the Manager** (the default): the Manager's own
  [update channel](/manager/updates#update-channel-stable-or-beta), Stable or Beta.
- **Stable**: the library's newest release.
- **Beta**: also every effect added since, as soon as it's merged.

This page lists every effect in the library, so the newest ones may show in the Manager on the Beta channel only,
until the library's next release. Without a network the Manager uses the copy of the library it came with.

More about the Modules page: [Effect modules](/manager/open-stomp#effect-modules) in the Manager's guide.

## The effects

<!-- effects -->

## Write your own

An effect is a single C++ file, written with the firmware's [effect SDK](/firmware/sdk). To add yours to the library,
open a pull request in the [effects repository](/contribute/effects): its page says how, and what it's
checked for. A new effect needs no firmware or Manager release: once it's merged, it's on the Manager's **Library** tab
on the Beta channel, and on Stable from the library's next release.
