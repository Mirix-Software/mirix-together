// То же самое по-английски.
import type { Words } from './ru';

export const en: Words = {
  guest: 'Guest',

  pill: 'Mirix Together: click to open, drag to move',
  icon: {
    open: 'Mirix Together: open the panel',
    allow: 'Mirix Together: click to allow access to Kinopoisk'
  },

  status: {
    creating: 'creating a room…',
    joining: 'joining…',
    online: 'in a room',
    lost: 'reconnecting…',
    connecting: 'returning…',
    out: 'not in a room'
  },

  enter: {
    name: 'Your name',
    create: 'Create a room',
    code: 'code',
    join: 'Join',
    mute: 'don’t show on this site',
    unmute: 'show on this site again'
  },

  refused: {
    noRoom: 'Room not found or expired',
    full: 'The room is full',
    badCode: 'A code has 6 characters, like QWE234',
    badName: 'Enter your name',
    busy: ['Too many attempts', 'wait a little'],
    version: ['The extension is out of date', 'update it'],
    offline: ['The server is not responding', 'try again'],
    notNow: ['Something went wrong', 'try again'],
    kicked: 'You were removed from the room',
    autoplay: ['The browser blocked autoplay', 'click the player, then it will go on by itself']
  },

  room: {
    copy: 'Copy the code',
    copied: 'copied!',
    notCopied: 'failed',
    share: 'send the code to a friend who has this extension',
    leave: 'Leave the room',
    // Подпись «12 серия» одна на всю комнату, в ней могут быть и русские.
    episode: (label) => label.replace(/^(.+) серия$/u, 'Episode $1')
  },

  person: {
    you: 'you',
    rename: 'Change name',
    ping: 'Ping to the server',
    ms: 'ms',
    kick: (name) => `Remove ${name}`,
    state: {
      offline: 'offline',
      away: 'not at the player',
      other: 'on another page',
      off: 'video not started',
      pick: 'choosing a video',
      ad: 'ad break',
      buff: 'loading the video',
      play: 'watching',
      pause: 'paused'
    }
  },

  newYear: {
    on: 'Turn on the New Year look',
    off: 'Turn off the New Year look',
    toss: 'Throw a snowball',
    tossAt: (name) => `Throw a snowball at ${name}`,
    hit: (name) => `Snowball from ${name}`
  },

  ask: {
    title: 'Please confirm',
    cancel: 'Cancel',
    leaveTitle: 'Leave the room?',
    leave: 'Are you sure you want to leave the room?',
    leaveOk: 'Leave',
    kick: (name) => `Remove ${name} from the room?`,
    kickOk: 'Remove',
    mute: (site) => `Stop showing Mirix Together on ${site}? You can bring it back with the extension icon in the browser toolbar.`,
    muteOk: 'Don’t show'
  },

  apart: {
    goTo: (site) => `Go to ${site}`,
    goHere: 'Go to this video',
    left: 'You opened another video',
    shareThis: 'Watch this one together',
    back: 'Back to the room',
    otherFilm: 'The room is watching another video',
    friendWatches: (title) => `Your friend is watching: ${title}`,
    stay: 'Stay here',
    shareMine: 'Watch my video together',
    otherEpisode: 'The room is watching another episode',
    roomWatches: (label) => `The room is watching: ${label}`,
    pickYourself: 'could not switch by itself, choose this episode and dub in the player',
    noPlayer: ['No player has started', 'try another player on the page'],
    noAccess: (site) => `No access to the player on ${site}`,
    allow: 'click the Mirix Together icon in the browser toolbar and allow access, the page will reload',
    intro: ['An ad or an intro is playing', 'sync starts together with the episode']
  },

  sync: {
    waitAd: (name) => `waiting for ${name} to finish an ad`,
    waitLoading: (name) => `waiting for ${name} to load the video`,
    waitPress: (name) => `waiting for ${name} to click the player`,
    adLeft: (seconds) => `ad, ${seconds}s left, then sync goes on`,
    ad: 'ad, then sync goes on',
    adInPlayer: 'ad in the player, then sync goes on',
    syncing: 'syncing…',
    bySpeed: (seconds) => `catching up by speed (${seconds}s)`,
    bySeek: 'catching up by seeking…',
    noPage: 'open a page with a video',
    noAccess: (site) => `no access to the player (${site})`,
    noVideo: 'waiting for a video in the player…',
    offline: 'offline, returning to the room…',
    yourChoice: 'waiting for your choice in the player',
    yourPress: 'waiting for you to click the player',
    loading: 'loading the video…',
    alone: 'only you are in the room now',
    together: 'in sync',
    paused: 'paused',
    drift: (state, seconds) => `${state} (±${seconds}s)`,
    ended: 'the episode is over',
    otherVideo: 'you are watching another video'
  },

  access: {
    page: 'Mirix Together: access to sites',
    title: 'One step left, allow access',
    why: 'Firefox does not give extensions access to sites at installation, you confirm it yourself. Until then the watch party button will not appear on pages.',
    kinopoisk: 'Allow on Kinopoisk',
    all: 'Allow on all sites (anime, series)',
    whyAll: '“All sites” is needed where the player lives in a nested frame (animego, yummyanime and the like): its address is not known in advance.',
    checking: 'Checking access…',
    allGiven: 'Access to all sites is given, you can watch together anywhere.',
    kinopoiskGiven: 'Access to Kinopoisk is given. Anime sites need access to all sites.',
    none: 'No access yet, the extension stays silent on pages.',
    refused: 'Access was not given, the extension will not work without it.',
    failed: (error) => `The request failed: ${error}`
  }
};
