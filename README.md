# open-stomp-site

The website at [open-stomp.dev](https://open-stomp.dev): [VitePress](https://vitepress.dev), on GitHub Pages.

Its own pages are the home page, [Download](download.md), [Compatibility](compatibility.md), [iPhone and iPad](ios.md), the
[Contribute](contribute.md) overview and [the cleanup cycle](cleanup-cycle.md). Everything else is kept next to the code it describes, and copied in when the
site builds:

| Section | From |
|---|---|
| `/firmware/` | [open-stomp-firmware](https://github.com/JackMechem/open-stomp-firmware)'s `docs/guide` |
| `/firmware/effects-library` | [effects-library.md](effects-library.md) here, with every effect's `README.md` from [open-stomp-effects](https://github.com/JackMechem/open-stomp-effects) |
| `/manager/` | [open-stomp-manager](https://github.com/JackMechem/open-stomp-manager)'s `docs` and `CHANGELOG.md` |
| `/library/`, `/protocol/`, `/nam/` | [open-stomp-lib](https://github.com/JackMechem/open-stomp-lib)'s `docs` and `CHANGELOG.md` |
| `/api/` | the library's rustdoc |
| `/app/` | the Manager in the browser: open-stomp-manager's `web/`, from its main branch |
| `/contribute/` | `contribute.md` here (its index) and `cleanup-cycle.md`; each repository's `CONTRIBUTING.md`, the firmware's `docs/dev/` and `docs/VERSIONING.md`, open-stomp-effects' `README.md`, and this README |

To change a page in those sections, change it in its repository: the "Edit this page" link on each page goes there.

## Stable and beta docs

The site holds two sets of docs, chosen in the header's **Stable / Beta** menu:

| | Where | Firmware and Manager pages from |
|---|---|---|
| **Stable** | the root (`open-stomp.dev/`) | their newest stable releases (tags) |
| **Beta** | `open-stomp.dev/beta/` | their main branches: the newest betas and what's coming |

The library's pages, the effects library and this repository's own come from main in both. Each beta page starts with a note and a link to
the same page in the stable docs. A local build is the stable docs from your checkouts as they are; to build the beta
docs as CI does, add `SITE_CHANNEL=beta SITE_BASE=/beta/ SITE_OUT=.vitepress/dist/beta`.

## Building

Check the other repositories out next to this one (or set `OPEN_STOMP_FIRMWARE`, `OPEN_STOMP_MANAGER`,
`OPEN_STOMP_LIB` and `OPEN_STOMP_EFFECTS` to where they are), then:

```sh
pnpm install
pnpm dev      # a live preview; pages copied from the other checkouts follow their changes
pnpm build    # into .vitepress/dist
```

The Download page reads the newest firmware and Manager releases from GitHub as it builds. Without an
open-stomp-effects checkout the site builds without the Effects library pages.

## Publishing

`.github/workflows/pages.yml` builds and publishes the site on every push here, and every 30 minutes rebuilds it if
one of the other repositories (or its releases) changed since the last build.

## Licence

MIT or Apache-2.0, at your option. The pages copied in from other repositories keep their own licences.
