# Contribute

Open Stomp is free software, and help is welcome: bug reports, testing on your pedal, fixes to the docs, effects and
code. This section is for anyone who wants to change a part of the project. To play the pedal or use the app, see
the [firmware's guide](/firmware/) and the [Manager's guide](/manager/) instead. To talk things over first, join the
[Open Stomp Discord](https://discord.gg/PRADes59ZH).

## Where to start

Each repository has its own contributing guide. Start with the one for the part you want to change:

| Part | Repository | Start with |
|---|---|---|
| The firmware: everything that runs on the pedal with Open Stomp, and its user guide | [open-stomp-firmware](https://github.com/JackMechem/open-stomp-firmware) | [Contributing to the firmware](/contribute/firmware), then [Firmware architecture](/contribute/firmware-architecture) |
| An effect for anyone to install from the Manager | [open-stomp-effects](https://github.com/JackMechem/open-stomp-effects) | [The effects repository](/contribute/effects), and the firmware's [effect SDK](/firmware/sdk) |
| A shell: another look for the pedal's screens | Your own; share the `.osshell` file | The firmware's [shell SDK](/firmware/shell-sdk) (a draft) |
| Open Stomp Manager, the desktop app | [open-stomp-manager](https://github.com/JackMechem/open-stomp-manager) | [Contributing to the Manager](/contribute/manager), then [Building](/manager/building) and [Architecture](/manager/architecture) |
| The library for SORAN's firmware, its protocol docs and NAM / IR conversion | [open-stomp-lib](https://github.com/JackMechem/open-stomp-lib) | [Contributing to the library](/contribute/library), then the [Protocol](/protocol/) pages |
| This website | [open-stomp-site](https://github.com/JackMechem/open-stomp-site) | [The website](/contribute/site) |

The pages in the Firmware, Manager, Library, Protocol and NAM & IR sections live next to the code they describe (the
[Effects library](/firmware/effects-library) page lists the effects from their own READMEs).
The **Edit this page on GitHub** link at the bottom of each page opens the right file.

## How changes are made

- **Issues first.** Report bugs and suggest features as issues in the repository they belong to. For anything bigger
  than a small fix, describe your plan in an issue before you start, so the approach is agreed first.
- **Pull requests** from a branch, one change each. CI builds and tests every pull request.
- **Docs with the change.** A change users would notice updates the guide page that describes it.
- **Firmware and Manager together.** A firmware feature the Manager shows needs a pull request in each, linked to
  each other.
- **Cleanups follow a checklist.** Every so often the code gets a pass that changes no features, only clarity, size
  and stability: [the cleanup cycle](/contribute/cleanup-cycle).

## Releases and betas

The firmware and the Manager publish betas (versions like `1.1.0-beta.1`) before a stable release. The maintainer
makes the releases: [firmware versions and releases](/contribute/firmware-versions), [Manager releases](/manager/releasing).

This website has two sets of docs. The stable docs, at the root, come from the newest stable releases of the firmware
and the Manager. The [beta docs](https://open-stomp.dev/beta/) come from their main branches, so a merged change
shows there first.

## Support the project

Open Stomp is free and stays free. If it's useful to you and you'd like to support the time that goes into it, you
can [sponsor it on GitHub](https://github.com/sponsors/JackMechem). Bug reports and testing help just as much.
