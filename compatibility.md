# Compatibility

Which pedals work with the Open Stomp firmware, Open Stomp Manager and the open-stomp library.

## The Open Stomp firmware

| Pedal | Result | Tested by |
|---|---|---|
| **SORAN Dual Stomp Lite** | Everything works | Maintainer and users |
| **SORAN Dual Stomp** | Everything works, the expression pedal included (volume, wah, or mapped to any control) | Maintainer and users |
| **SORAN Tiny Stomp** | Everything works; its missing buttons are on the screen ([Tiny Stomp: knob only](/firmware/controls#tiny-stomp-knob-only)) | Maintainer and users |
| **LEKATO ME-100** | Everything works: editing, saving presets, NAM and IR imports, Bluetooth (Open Stomp 1.1.1, Manager 0.13.0, Windows 11) | A user ([report](https://github.com/JackMechem/open-stomp-lib/issues/20)) |
| **LEKATO ME-05** | Works | A user |
| **Strich Pipe Tones** | Everything works. The clean input sounding brighter than on stock was fixed in 1.2.1-beta.1 ([#90](https://github.com/JackMechem/open-stomp-firmware/issues/90)) | Several users, on several platforms |
| **Strich Master Tone** | Everything works | Several users, on several platforms |

One update file fits all of them. The maintainer tests every release on one unit of each SORAN pedal, starting from
SORAN's firmware V1.1.1; users run it on their own units and the rebrands above. A rebrand of these pedals with a
different layout or hardware revision may not be recognised. The install checks the file against a backup of your own pedal first,
and refuses it if the pedal's layout isn't one it knows. See [Install](/firmware/install).

Open Stomp Manager **0.11** and newer edit the pedal on Open Stomp, over USB or Bluetooth. The library speaks only
SORAN's protocol, so it is for pedals on SORAN's firmware.

## Manager and library on SORAN's firmware

| Pedal | Firmware | Connection | Result | Tested by |
|---|---|---|---|---|
| **SORAN Dual Stomp Lite** | V1.1.1 | USB and Bluetooth (Linux, macOS) | Everything works | Maintainer |
| **SORAN Dual Stomp** | V1.1.1 | USB (Linux) | Everything works; the expression pedal isn't visible over USB (see below) | Maintainer |
| **SORAN Tiny Stomp** | V1.1.1 | USB (Linux) | Everything works, NAM and IR imports included | Maintainer |
| **Strich Master Tone** | V1.1.0 | USB and Bluetooth (Ubuntu, `.deb` package) | Works, NAM and IR imports included | [Matt Garman](https://github.com/matt-garman) and other users |

- **Same pedal underneath:** the Dual Stomp, the Tiny Stomp and the Strich Master Tone (a rebranded Dual Stomp Lite) all
  identify themselves like the Lite over USB (`SORAN JME STOMPBOX`, ID `3962:2000`), and presets, NAM and IR slots
  are the same.
- **Dual Stomp expression pedal:** it works on the pedal itself, and its toe switch swaps volume and wah mode, but the
  firmware doesn't send it over USB. Moving it or pressing the toe switch sends no MIDI and changes no record the
  pedal can be asked for, and the pedal ignores the unused CCs `0x3C`–`0x3E`. So Open Stomp Manager can't show the
  pedal's position or set its mode, and SORAN's own app can't either.
- **Bluetooth on Linux:** distributions whose BlueZ includes its MIDI plugin (Ubuntu, for one) are handled since
  Manager 0.10.1. See [Bluetooth on Linux](/manager/troubleshooting#bluetooth-on-linux) if it still won't connect.

## Check your pedal

A compatible pedal shows up as USB ID `3962:2000`, named `JME STOMPBOX`, whatever the brand on the case.

::: code-group

```sh [Linux]
lsusb | grep 3962:2000      # Bus 003 Device 007: ID 3962:2000 SORAN JME STOMPBOX
amidi -l                    # IO  hw:3,0,0  JME STOMPBOX MIDI 1
```

```sh [macOS]
system_profiler SPUSBDataType | grep -A4 "JME STOMPBOX"
```

:::

Open Stomp Manager shows the firmware version in the top bar once it's connected. On Open Stomp, the pedal keeps
the same USB ID and shows up as `Open Stomp custom firmware`.

## Report your pedal

Tried a pedal or firmware version that isn't in the tested list? A report helps everyone, whether it worked or not.

1. Open a [hardware report](https://github.com/JackMechem/open-stomp-lib/issues/new?template=hardware_report.yml).
2. Include the pedal, its firmware version, your OS, and USB or Bluetooth.
3. Say what worked and what didn't: connecting, editing, saving presets, NAM and IR imports.
4. On Linux, add the output of `lsusb` and `amidi -l`.
