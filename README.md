# open-stomp-site

The website at [open-stomp.dev](https://open-stomp.dev): [VitePress](https://vitepress.dev), on GitHub Pages.

Its own pages are the home page, [Download](download.md) and [Compatibility](compatibility.md). Everything else is
kept next to the code it describes, and copied in when the site builds:

| Section | From |
|---|---|
| `/firmware/` | [open-stomp-firmware](https://github.com/JackMechem/open-stomp-firmware)'s `docs/guide` |
| `/manager/` | [open-stomp-manager](https://github.com/JackMechem/open-stomp-manager)'s `docs` and `CHANGELOG.md` |
| `/library/`, `/protocol/`, `/nam/` | [open-stomp-lib](https://github.com/JackMechem/open-stomp-lib)'s `docs` and `CHANGELOG.md` |
| `/api/` | the library's rustdoc |

To change a page in those sections, change it in its repository: the "Edit this page" link on each page goes there.

## Building

Check the three repositories out next to this one (or set `OPEN_STOMP_FIRMWARE`, `OPEN_STOMP_MANAGER` and
`OPEN_STOMP_LIB` to where they are), then:

```sh
pnpm install
pnpm dev      # a live preview; pages copied from the other checkouts follow their changes
pnpm build    # into .vitepress/dist
```

The Download page reads the newest firmware and Manager releases from GitHub as it builds.

## Publishing

`.github/workflows/pages.yml` builds and publishes the site on every push here, and every 30 minutes rebuilds it if
one of the three repositories (or its releases) changed since the last build.

## Licence

MIT or Apache-2.0, at your option. The pages copied in from other repositories keep their own licences.
