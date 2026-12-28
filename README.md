<p align="center">
  <img src="icons/icon128.png" width="128" height="128" alt="Mirix Together icon">
</p>

<h1 align="center">Mirix Together</h1>

<p align="center">
  A free and open source watch party extension for Chrome and Firefox.<br>
  Watch anime, movies and series together with friends, wherever you are.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/njhpmakeekhpmkfidipcoapgofhbjpod"><strong>Install for Chrome</strong></a> ·
  <a href="https://addons.mozilla.org/firefox/addon/mirix-together/"><strong>Install for Firefox</strong></a> ·
  <a href="https://mirix.tv/en/together/">Website</a> ·
  <a href="#how-to-watch-together">How to use</a> ·
  <a href="#where-it-works">Where it works</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <img src="docs/images/en/cover.webp" alt="Mirix Together, a browser extension to watch movies and anime together at a distance">
</p>

Mirix Together is a browser extension that plays the same video at the same second for up to ten people. Everyone opens the movie on the site they already use, one person creates a room and sends a six-character code to the others. From then on play, pause, seeking and speed are shared, and on anime sites the episode, the dub and the player are shared too. There is no sign-up, no ads and no analytics, and the video never passes through our server.

It works on Kinopoisk, AnimeGO, YummyAnime and other sites with an ordinary HTML5 player.

## How to watch together

1. Install the extension from the [Chrome Web Store](https://chromewebstore.google.com/detail/njhpmakeekhpmkfidipcoapgofhbjpod) or from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/mirix-together/). Everyone in the room needs it.
2. Open a movie or an episode. On Kinopoisk press the round Mirix button on the page. On any other site press the extension icon next to the address bar and allow access first.
3. Press "Create a room" and send the code to your friends.
4. A friend opens the same panel in their browser, enters the code and presses "Join". The extension offers to open your video, and you watch in sync.

<table>
  <tr>
    <td><img src="docs/images/en/watch-together-long-distance.webp" alt="A cat and a fox in two different cities watch a movie together on one couch"></td>
    <td><img src="docs/images/en/pause-for-everyone.webp" alt="One person presses pause and the video stops for everyone in the room"></td>
  </tr>
  <tr>
    <td><img src="docs/images/en/room-code-no-sign-up.webp" alt="A room opens by a six-character code without registration"></td>
    <td><img src="docs/images/en/room-waits-for-ads.webp" alt="The room waits until ads are over for every person"></td>
  </tr>
</table>

## Features

- **Shared player.** Play, pause, seeking and playback speed work for the whole room.
- **Shared episode, dub and player.** Switch the episode or the dub on an anime site once, and it switches for everyone.
- **Patience with ads and loading.** If a friend gets an ad or a slow connection, the room waits and goes on by itself.
- **Smooth catch-up.** Small differences are evened out by playback speed, not by jumps.
- **Everyone is visible.** You see who is watching, who is on pause, who has an ad and who has a weak connection.
- **A room is hard to lose.** A page reload or a lost connection brings you back to the same place.
- **Chrome and Firefox in one room.** Friends do not need the same browser.
- **No accounts.** Up to ten people in a room, a name and a code are enough.
- **English and Russian.** The panel follows the languages of your browser.
- **New Year look.** From December 15 to January 14 snow falls in the panel and settles on its edge and button, sweeps away under the mouse and grows back, a garland lights a bulb for everyone who joins, and you can throw a snowball right into the screen of a friend. The snowflake in the header turns it all off.

## Where it works

| Site | Play, pause, seek, speed | Episode | Dub and player |
| --- | --- | --- | --- |
| Kinopoisk online cinema, `hd.kinopoisk.ru` | shared | shared | everyone chooses their own |
| AnimeGO | shared | shared | shared |
| YummyAnime | shared | shared | shared |
| Other sites with an HTML5 player | shared | shared if the episode is in the page address or in a list next to the player | shared if the player has a list of dubs |

Everyone needs their own access to the video. If a film requires a subscription, every person in the room needs it. The extension does not share accounts, does not unlock anything and does not block ads.

| Browser | Status |
| --- | --- |
| Chrome 116 or newer | tested |
| Firefox 140 or newer | tested |
| Edge, Opera, Yandex Browser and other Chromium browsers | install from the Chrome Web Store, people use it there, we do not test it |
| Phones and TVs | not tested |

In Chrome the extension gets only Kinopoisk on installation. Firefox gives nothing until you agree, so a page with two buttons opens after the installation. For other sites the extension asks for access to all of them at once, because their players live in frames on domains that nobody can list in advance.

## FAQ

### How do I watch anime together with a friend online?

Both of you install Mirix Together. Open an episode on AnimeGO, YummyAnime or another site, create a room and send the code. The episode, the dub, the player, the pause and the position will be the same for both of you.

### How do I watch Kinopoisk together at a distance?

Open the film at `hd.kinopoisk.ru`, press the round Mirix button, create a room and send the code. Your friend joins, presses the button that leads to the same film and watches it in their own account.

### Can we watch a movie together long distance, from different countries?

Yes. Only short messages travel between you, not the video, and the extension takes the network delay into account. The video itself has to be available in both countries.

### Does it stream or host the video?

No. Mirix Together has no player, no catalog and no links to movies. It controls the player on the page that you opened yourself, so the quality and the sound stay as usual.

### Is it free?

Yes. No ads, no accounts, no paid plan, and the source code is open.

### Can one person use Chrome and another one Firefox?

Yes, the room is the same. Everyone needs version 3.0.0 or newer, because older versions cannot see new rooms.

### Is there a chat or a voice call?

No. The extension only keeps the video in sync, so call each other in the messenger you already use.

### Does it work on a phone?

We have not tested it. Chrome for phones does not support extensions.

### Is Mirix Together an alternative to Teleparty or Rave?

If you watch on Kinopoisk or on anime sites in a desktop browser, yes. It is not made for Netflix or Disney+, and it has no chat.

### Can I run my own server?

Yes. The server is open source as well, see [mirix-together-server](https://github.com/Mirix-Software/mirix-together-server). Set its address in `src/background/config.ts` and build the extension.

## How the sync works

- **The room keeps a wish, not a player.** The server stores what to watch, whether it plays, the second and the speed. Every browser follows the room and not the player of a friend, so one slow computer does not drag the others.
- **One clock.** Browsers compare their clocks with the server and know which second should be on the screen right now, whatever the network delay is.
- **The press works at once.** The person who pressed sees the result immediately, and the server settles who was the last if two people pressed together.
- **Catching up without jerks.** After a seek the extension aims a little ahead, as far as this player usually needs to load. The rest is evened out by changing the speed by up to 5 %.
- **A person or the site.** The extension tells a press of a person from a pause made by the site, by an ad or by the browser. Only people change the room.

The protocol and the rules of a room are described in the [server repository](https://github.com/Mirix-Software/mirix-together-server#how-it-keeps-people-in-sync).

## Privacy

While you are in a room, the extension sends the server the room code, the name you entered, the address and the title of the video page, the episode, the dub, the player, the position and the state of the player. Only the people in your room see it. The data lives in the memory of the server, and your name is deleted as soon as you leave. The extension does not read cookies, passwords or the content of the video, and there is no analytics in it.

The full text is in [PRIVACY.md](PRIVACY.md).

## Build from source

You need [Bun](https://bun.sh) 1.5.0 and nothing else.

```bash
git clone https://github.com/Mirix-Software/mirix-together.git
cd mirix-together
bun install
bun run build --keep-version
```

Open `chrome://extensions`, turn on developer mode, press "Load unpacked" and choose the folder of the repository. The built `dist/` is committed, so this works even without a build.

For Firefox run `bun run build:firefox --keep-version`, then open `about:debugging`, choose "This Firefox", "Load Temporary Add-on" and pick `firefox/manifest.json`.

<details>
<summary>Checks</summary>

| Command | What it checks |
| --- | --- |
| `bun run typecheck` | types of the extension, of the scripts and of the model |
| `bun run check-bundle` | `dist/` is built from these very sources, byte for byte |
| `bun run model` | about 13,000 simulated sessions in 158 scenarios |
| `bun run model '' 5` | the same scenarios with 5 % of the sessions, takes seconds |

The model runs the real engine of the extension against the real code of the server. People, players, ads, bad networks, sleeping laptops and restarts are simulated, and after each session everybody has to be on the same second.

</details>

<details>
<summary>What is where</summary>

| Folder | Contents |
| --- | --- |
| `src/sync/shared` | protocol and rules of a room, the same files as on the server |
| `src/sync/extension` | sync engine, does not know about any site |
| `src/content` | site menus, search for the player, ads, fullscreen |
| `src/kp-bridge` | small script for the Kinopoisk player |
| `src/background` | service worker, server address, access to sites |
| `src/ui` | panel, React in a closed shadow root |
| `src/words` | texts of the panel in English and Russian |
| `_locales` | name and short description for the stores |
| `src/onboarding` | page that asks Firefox for access |
| `model` | simulated sessions |
| `dist` | built files, exactly what the stores have |

Comments in the code are in Russian. [BUILD.md](BUILD.md) is for reviewers of Firefox Add-ons.

</details>

## Feedback

Found a bug or want another site? [Open an issue](https://github.com/Mirix-Software/mirix-together/issues) in English or in Russian. Name the site, the browser, the version of the extension and what everyone in the room saw.

Mirix Together is an independent project and is not affiliated with Kinopoisk, AnimeGO or YummyAnime.

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
