---
title: iPhone and iPad
---

# The Manager on an iPhone or iPad

Open Stomp Manager runs on an iPad over Bluetooth, inside a free app called **MIDIWeb Browser**. Safari, Chrome and the
other ordinary browsers on an iPhone or iPad can't do it: they don't let a page talk to MIDI devices.

It has been tested on an iPad. An iPhone should work the same way, but nobody has reported trying it yet.

## What you need

- An iPhone or iPad with iOS / iPadOS 17.6 or later.
- [MIDIWeb Browser](https://apps.apple.com/us/app/midiweb-browser/id6757226617) from the App Store. It is free, and made by
  someone else, not by Open Stomp.
- A pedal that already runs the Open Stomp firmware. The firmware can't be installed from an iPhone or iPad: use the
  [desktop app](/download) on a computer.

## Connect

1. On the pedal, turn on **Settings > USB and Bluetooth > Bluetooth** (it is on unless you turned it off).
2. Make sure no other phone or computer is connected to the pedal. The Bluetooth logo in the pedal's status bar means one is.
3. Open **MIDIWeb Browser** and go to `open-stomp.dev/app/`.
4. Tap **Bluetooth**. If the app asks to use MIDI or Bluetooth, allow it.
5. In the window that opens, connect **Open Stomp**, then close the window. If the Manager asks you to tap **Bluetooth**
   again, do that.

The first connection takes a moment while the Manager reads the pedal's presets.

## If it doesn't work

- **"This browser can't reach a pedal"**: the page is open in Safari or another ordinary browser. Open it in MIDIWeb Browser.
- **"The Manager couldn't start"**: close MIDIWeb Browser completely, open it again and reload the page.
- **Open Stomp isn't in the list**: another device is probably connected to it. Disconnect it there, or turn the pedal's
  Bluetooth off and on in its settings.
- **It's in the list but the Manager doesn't connect**: disconnect **Open Stomp** in that window, connect it again, then
  reload the page.

Still stuck? Ask on the [Open Stomp Discord](https://discord.gg/PRADes59ZH), and say which iPhone or iPad and which
iOS version you have.
