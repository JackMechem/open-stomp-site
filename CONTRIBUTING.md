# Contributing to open-stomp.dev

Thanks for helping with the website and the guides!

## Where a page lives

Most pages aren't in this repository. Each guide is kept next to the code it describes and copied in when the site
builds (see the table in the [README](README.md)):

- `/firmware/` pages: [open-stomp-firmware](https://github.com/JackMechem/open-stomp-firmware), `docs/guide/`
- `/manager/` pages: [open-stomp-manager](https://github.com/JackMechem/open-stomp-manager), `docs/`
- `/library/`, `/protocol/`, `/nam/`: [open-stomp-lib](https://github.com/JackMechem/open-stomp-lib), `docs/`

The **Edit this page** link at the bottom of every page goes to the right file. Fixes to those pages are pull
requests in that repository.

This repository has the home page, Download, Compatibility, the Contribute overview, and the site itself: its
layout, theme, sidebars and build (`.vitepress/`).

## Trying a change

Check the other repositories out next to this one, then `pnpm install` and `pnpm dev` for a live preview (see
[Building](README.md#building)). `pnpm build` must pass; CI builds every pull request the same way.

## Pull requests

Small fixes (a typo, a broken link) can go straight to a pull request. For bigger changes to the site's layout or
structure, open an issue first so we can agree on it.

## Code of conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
