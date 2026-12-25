# Privacy policy of Mirix Together

[Русский](PRIVACY.ru.md)

Updated on 23 December 2026.

## In short

The extension keeps video playback in sync between people in one room. It does not collect your viewing history, shows no ads, does not sell data and does not pass it to third parties.

## What data is processed

**Stays on your device only.**

- the name you entered in the panel, so that you do not have to type it again
- the list of sites where you hid the panel
- the place of the extension button, separately for each site
- whether you want the New Year look

Until the browser is closed its memory also holds the room code, a random key of your seat and the last state of the room. Thanks to that a page reload does not throw you out of the room.

**Sent to the sync server kino.mirix.tv while you are in a room.**

- the room code and a random key by which the server recognizes you after a lost connection
- the name you entered
- the address and the title of the page with the video, so that everyone gets to the same page
- the episode, the dub and the player, if the site shows them
- your actions with the player, that is pause, play, seeking and speed
- the playback position, the length of the video and the state of the player, including the fact that an ad is playing
- the delay of your connection to the server
- during the New Year holidays, a mark that your panel shows snowballs, and at whom you throw yours

People in your room see your name, the shared video, your position, the state of your player and the delay of your connection. The person you throw a snowball at sees that it was you.

Nothing else. The extension does not read or send the content of the video, the sound, the picture on the screen, cookies, passwords or the data of your accounts.

## How long it is kept

The data of a room lives in the memory of the server. When you leave the room, your name is deleted at once, and if the connection was lost, within an hour. The room itself is deleted 6 hours after the last person is gone. There are no databases and no logs of what you watch.

The web server keeps an ordinary technical log of connections with the IP address and the time. It is needed to protect the server from overload and to look for failures, and it is kept for about two weeks. It contains no names, no room codes and no page addresses.

## What the extension does on a page

The extension controls the player that is already open on the site. It pauses, plays, seeks and switches episodes, which is what you would do by hand, only for everyone in the room at the same time.

On Kinopoisk it does two more things.

- it reads the borders of ads, openings and credits from the player to count the time of an episode correctly. This data does not leave your device
- it presses the built-in "Skip" button of an ad when the site allows it. This is the same button that you would press, the extension does not block ads

On sites that have the CVH player the extension removes it from the page. That player keeps a second copy of the video for the same episode, and the sync breaks because of it.

## Access to sites

In Chrome access to Kinopoisk is given at installation. Access to other sites, and in Firefox to Kinopoisk as well, is given only after you confirm it yourself. Without your confirmation the extension does not work there.

Wide access is needed because players on video sites live in frames on domains that are not known in advance and cannot be listed.

## Third parties

The data is not sold, not passed to advertising networks, not used for profiling and not used to assess creditworthiness. There are no analytics and no trackers in the extension.

## Changes

Significant changes will appear on this page with a new date. Earlier texts can be seen in the history of the file.

## Contact

Ask questions in [Issues](https://github.com/Mirix-Software/mirix-together/issues). If the question is private, write to the address given on the page of the extension in the Chrome Web Store.
