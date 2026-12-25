# Build instructions (for AMO reviewers)

This file is in English on purpose: it exists for Mozilla add-on reviewers.
Comments in the code are in Russian.

## Why source is submitted at all

`dist/` is generated. `build.ts` runs Bun's bundler over `src/`: TypeScript and
TSX modules are concatenated into one file per entry point and JSX is transpiled
to plain JavaScript. Nothing is minified or obfuscated, minification is
deliberately switched off, so the shipped files keep their original identifiers
and indentation. They are still machine-generated, which is what triggers the
source-code requirement.

## Toolchain

[Bun](https://bun.sh) 1.5.0, pinned in `package.json` (`packageManager`) and in
`scripts/check-bundle.ts`. That is the whole list: no Node, no npm, no system
libraries. Use exactly this version, other versions emit slightly different React
CJS wrappers in `dist/content.js`.

## Build

```
bun install --frozen-lockfile
bun run build.ts --release 3.1.0 --firefox
```

This writes two directories:

    dist/       content.js, background.js, kp-bridge.js,
                onboarding.js, onboarding.html
    firefox/    manifest.json + a copy of dist/, icons/ and _locales/

The submitted package is exactly the contents of `firefox/`, zipped:

```
cd firefox && zip -r ../mirix-together-3.1.0-firefox.zip manifest.json dist icons _locales
```

## Verifying the build matches the sources

The build is byte-for-byte reproducible under the same Bun version:

```
bun run check-bundle    # rebuilds and compares SHA-256 of every shipped file
bun run typecheck       # tsc --noEmit
```

`dist/` is included in this archive so that `check-bundle` has something to
compare with.

## Layout

    src/content      site adapters and access to the page's own <video>
    src/sync         synchronization engine, shared protocol types
    src/background   service worker / event page, site permissions
    src/ui           room panel, React in a closed shadow root
    src/kp-bridge    small main-world script for hd.kinopoisk.ru only
    src/onboarding   page that asks for host permissions in Firefox
    src/words        texts of the panel in Russian and English
    _locales         name and description for the stores

The room server is a separate program and is not part of the add-on, its code is at
https://github.com/Mirix-Software/mirix-together-server

## Why there are two manifests

There is only one hand-written manifest, `manifest.json` (Chrome). The Firefox
one is derived from it at build time by `firefoxManifest()` in `build.ts`, which
changes exactly four things: event page instead of a service worker,
`browser_specific_settings`, a different `name`, and dropping
`minimum_chrome_version`.

## Linter warnings

The two `innerHTML` warnings in `dist/content.js` point at react-dom's handler of
`dangerouslySetInnerHTML`. The add-on never uses that prop, `src/` contains no
`innerHTML`.
