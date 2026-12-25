// src/sync/extension/browser.ts
var browserHost = {
  now: () => Date.now(),
  steady: () => performance.now(),
  after(ms, run) {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  }
};

// src/sync/extension/journal.ts
var PER_TAB = 5000;

class JournalBook {
  on;
  switched;
  tabs = new Map;
  constructor(on, switched) {
    this.on = on;
    this.switched = switched;
  }
  get isOn() {
    return this.on;
  }
  enable(on) {
    this.on = on;
    this.switched(on);
  }
  write(entry) {
    if (!this.on)
      return;
    const page = this.tabs.get(entry.tabId) ?? [];
    this.tabs.set(entry.tabId, page);
    page.push(entry);
    if (page.length > PER_TAB * 1.1)
      page.splice(0, page.length - PER_TAB);
  }
  read(tabId) {
    const pages = tabId === undefined ? [...this.tabs.values()] : [this.tabs.get(tabId) ?? []];
    return pages.flatMap((page) => page.slice(-PER_TAB)).sort((a, b) => a.at - b.at);
  }
  clear() {
    this.tabs.clear();
  }
}

// src/sync/extension/choice.ts
var PARTS = ["episode", "dub", "player"];
function sameChoice(a, b) {
  return PARTS.every((part) => !a[part] || !b[part] || a[part].key === b[part].key);
}
function canPress(wanted, { items }) {
  return !items || items.some((item) => item.key === wanted.key && !item.broken);
}

class Substitutes {
  own;
  players;
  refused = new Set;
  constructor(saved) {
    this.own = new Map(saved?.own);
    this.players = new Map(saved?.players);
  }
  save() {
    return { own: [...this.own], players: [...this.players] };
  }
  target(picked, local) {
    return {
      episode: this.ownFor("episode", picked.episode) ?? picked.episode,
      dub: this.reachable("dub", picked.dub, local),
      player: this.reachable("player", picked.player, local)
    };
  }
  usable(part, wanted, menu) {
    const item = menu.items?.find((one) => one.key === wanted.key);
    return !menu.items || item !== undefined && !this.isBroken(part, item);
  }
  isBroken(part, item) {
    return item.broken || this.refused.has(`${part} ${item.key}`) || part === "player" && this.players.get(item.key) === "failed";
  }
  use(part, wanted, item) {
    this.own.set(part, { wanted: wanted.key, use: item });
  }
  choose(part, item) {
    this.own.delete(part);
    this.refused.delete(`${part} ${item.key}`);
    if (part === "player" && this.players.get(item.key) !== "works")
      this.players.delete(item.key);
  }
  refuse(part, item) {
    this.refused.add(`${part} ${item.key}`);
  }
  newEpisode() {
    this.refused.clear();
  }
  playerWorks(key) {
    this.players.set(key, "works");
    this.refused.delete(`player ${key}`);
  }
  playerDoubted(key) {
    if (!this.players.has(key))
      this.players.set(key, "doubted");
  }
  playerFailed(key) {
    this.players.set(key, "failed");
  }
  reachable(part, wanted, { parts, settled }) {
    const menu = parts[part];
    if (!wanted || !menu || !settled)
      return wanted;
    if (this.usable(part, wanted, menu) && !this.avoids(part, wanted, menu.chosen))
      return wanted;
    const own = this.ownFor(part, wanted);
    if (own && this.usable(part, own, menu))
      return own;
    return part === "dub" ? menu.chosen : this.otherPlayer(wanted, menu);
  }
  avoids(part, wanted, chosen) {
    if (part !== "player" || !chosen || chosen.key === wanted.key)
      return false;
    return this.players.get(wanted.key) === "doubted" && this.players.get(chosen.key) === "works";
  }
  ownFor(part, wanted) {
    const own = this.own.get(part);
    return own && own.wanted === wanted?.key ? own.use : null;
  }
  otherPlayer(wanted, menu) {
    const items = menu.items ?? [];
    const usable = items.filter((item) => !this.isBroken("player", item));
    return usable.find((item) => item.key === menu.chosen?.key) ?? usable.find((item) => this.players.get(item.key) === "works") ?? usable[0] ?? (canPress(wanted, menu) ? wanted : items.find((item) => !item.broken)) ?? wanted;
  }
}

// src/sync/extension/chooser.ts
var OWN_NEXT_MS = 2500;
var ADOPT_MS = 4000;
var PLAYER_FAIL_MS = 20000;
var LOADING_FAIL_MS = 60000;
var SILENT_FAILED_MS = 8000;
var SILENT_DOUBT_MS = 2500;
var RESTART_MS = [0, 1000, 2000, 4000];
var RESTART_LATER_MS = 1e4;
var REVIVED_MS = 30000;
var STEADY_MS = 3000;
var TOUCHED_MS = 2000;
var RETRY_MS = 2000;
var TRIES = 3;
var GIVE_UP_MS = 8000;
var BLIND_MS = 8000;
var GUESS_MS = 3000;
var ENDING_MS = 1e4;

class Chooser {
  parts;
  need = null;
  since = { wanted: "", episode: "", at: 0, ending: false };
  matchedAt = null;
  playerSeenAt;
  apart = new Set;
  pressing = null;
  pressed = null;
  pickedAt = -Infinity;
  touchedAt = -Infinity;
  endingAt = -Infinity;
  lastPlayer = null;
  quietSince;
  restarts = { player: "", count: 0, at: -Infinity };
  constructor(parts) {
    this.parts = parts;
    this.playerSeenAt = this.quietSince = this.now();
  }
  step(room) {
    const { crew, subs } = this.parts;
    const now = this.now();
    const wanted = [room.film?.id, ...PARTS.map((part) => room.picked[part]?.key)].join();
    if (wanted !== this.since.wanted)
      this.startOver(wanted, room.picked.episode?.key ?? "", now);
    const local = crew.menu();
    const target = subs.target(room.picked, local);
    const wrong = PARTS.find((part) => target[part] && local.parts[part] && local.chosen[part]?.key !== target[part].key);
    if (wrong)
      this.fix(wrong, target[wrong], local, room, now);
    else if (local.settled && this.seesEverything(room, local, now))
      this.settle(room, local, now);
    crew.identify();
    if (this.matchedAt === null || crew.playerOf(target))
      this.playerSeenAt = now;
    else if (now - this.playerSeenAt > ADOPT_MS)
      crew.adopt();
    this.revivePlayer(room, now);
    this.watchPlayer(room, local, now);
  }
  target(room) {
    return this.parts.subs.target(room.picked, this.parts.crew.menu());
  }
  touched() {
    this.touchedAt = this.now();
  }
  hearPlayer(script) {
    const report = script.report;
    if (report.ending)
      this.endingAt = this.now();
    if (report.works && this.now() - this.restarts.at > REVIVED_MS)
      this.restarts.count = 0;
    const player = script.of?.player;
    if (!player)
      return;
    if (report.works)
      this.parts.subs.playerWorks(player.key);
    this.lastPlayer = { key: player.key, startedAt: script.startedAt, works: report.works };
  }
  picked(room, part, item, before) {
    const { crew, subs, log } = this.parts;
    this.pickedAt = this.now();
    this.pressing = null;
    if (part === "player")
      this.judgeAbandoned(before.player);
    const wanted = room.picked[part];
    const menu = crew.menu().parts[part];
    const common = wanted?.key === item.key;
    const mayRepair = room.settled && (part !== "episode" || this.need?.what === "pick");
    if (!common && wanted && menu && mayRepair && !subs.usable(part, wanted, menu)) {
      log("own-choice", { part, use: item.key });
      subs.use(part, wanted, item);
      this.need = null;
      return false;
    }
    subs.choose(part, item);
    return !common;
  }
  menuChanged(room, script, was, at) {
    const look = script.menu;
    const part = PARTS.find((one) => was[one]?.chosen && look[one]?.chosen && was[one].chosen.key !== look[one].chosen.key);
    if (!part || this.parts.crew.ownerOf(part) !== script)
      return;
    if (part === "episode")
      this.parts.crew.episodeMoved(script);
    const old = was[part].chosen;
    const item = look[part].chosen;
    const now = this.now();
    const { pressed } = this;
    const ours = pressed?.part === part && pressed.key === item.key && now - pressed.at < GIVE_UP_MS;
    if (ours || now - this.pickedAt < 5000 || this.target(room)[part]?.key !== old.key)
      return;
    if (part !== "episode") {
      if (this.matchedAt !== null)
        this.leftBySite(part, old, item);
      return;
    }
    const steady = this.matchedAt !== null && now - this.matchedAt > STEADY_MS;
    if (!steady && now - this.touchedAt > TOUCHED_MS)
      return;
    this.parts.crew.episodeMovedByPlayer();
    this.takeEpisode(room, item, at);
  }
  menuCleared(room, guessed) {
    if (room.author !== this.parts.me())
      return;
    const { parts } = this.parts.crew.menu();
    for (const part of PARTS) {
      const guess = guessed.parts[part];
      const item = parts[part]?.guess ? null : parts[part]?.chosen;
      if (!guess?.guess || !item || item.key === guess.chosen?.key || room.picked[part]?.key !== guess.chosen?.key)
        continue;
      this.parts.act({ do: "pick", part, item });
    }
  }
  pageOpened(room, before, item, at) {
    if (item.key !== before && this.target(room).episode?.key === before)
      this.takeEpisode(room, item, at);
  }
  takeEpisode(room, item, at) {
    const next = this.now() - this.endingAt < ENDING_MS;
    this.parts.log(next ? "next-by-player" : "episode-by-player", { to: item.key });
    this.parts.act(next ? { do: "next", sel: room.sel, episode: item } : { do: "pick", part: "episode", item }, at);
  }
  leftBySite(part, old, item) {
    this.parts.log("left-by-site", { part, from: old.key, to: item.key });
    this.parts.subs.refuse(part, old);
  }
  judgeAbandoned(player) {
    const last = this.lastPlayer;
    if (!player || last?.key !== player.key || last.works)
      return;
    if (this.restarts.player === player.key && this.restarts.count > 0)
      return this.parts.subs.refuse("player", player);
    if (last.startedAt === null)
      return;
    const silent = this.now() - last.startedAt;
    if (silent < SILENT_DOUBT_MS)
      return;
    this.parts.log("abandoned", { player: player.key, silent });
    if (silent > SILENT_FAILED_MS)
      this.parts.subs.playerFailed(player.key);
    else
      this.parts.subs.playerDoubted(player.key);
  }
  startOver(wanted, episode, now) {
    if (episode !== this.since.episode)
      this.parts.subs.newEpisode();
    this.since = { wanted, episode, at: now, ending: now - this.endingAt < ENDING_MS };
    this.matchedAt = null;
    this.need = null;
    this.pressing = null;
    this.restarts.count = 0;
  }
  fix(part, wanted, local, room, now) {
    this.matchedAt = null;
    if (part === "episode" && room.auto && this.since.ending && now - this.since.at < OWN_NEXT_MS)
      return;
    if (part !== "episode" && !local.settled)
      return;
    const menu = local.parts[part];
    if (menu.guess && now - this.parts.crew.top.since < GUESS_MS)
      return;
    this.press(part, wanted, menu, local.settled, now);
  }
  press(part, wanted, menu, settled, now) {
    const { crew, log } = this.parts;
    const need = { what: "pick", part, wanted: wanted.label };
    if (!canPress(wanted, menu)) {
      if (settled)
        this.need = need;
      return;
    }
    const same = this.pressing?.part === part && this.pressing.key === wanted.key ? this.pressing : null;
    if (same && now - same.startedAt > GIVE_UP_MS)
      this.need = need;
    if (same && (same.tries >= TRIES || now - same.at < RETRY_MS))
      return;
    this.pressing = { part, key: wanted.key, startedAt: same?.startedAt ?? now, at: now, tries: (same?.tries ?? 0) + 1 };
    this.pressed = this.pressing;
    log("choose", { part, key: wanted.key, tries: this.pressing.tries });
    const owner = crew.ownerOf(part);
    if (owner)
      crew.tell(owner, { k: "choose", part, key: wanted.key });
  }
  settle(room, local, now) {
    this.pressing = null;
    this.need = this.brokenPlayer(local) ? { what: "no-player" } : null;
    this.matchedAt ??= now;
    if (!room.settled && room.author === this.parts.me()) {
      const shown = { episode: null, dub: this.replacement("dub", room, local), player: this.replacement("player", room, local) };
      this.parts.act({ do: "settle", sel: room.sel, shown });
    }
    if (!room.settled)
      return;
    for (const part of PARTS) {
      const shown = local.chosen[part];
      if (!shown)
        continue;
      if (shown.key === room.picked[part]?.key)
        this.apart.delete(part);
      else
        this.apart.add(part);
    }
  }
  replacement(part, room, local) {
    const wanted = room.picked[part];
    const listed = local.parts[part]?.items?.some((item) => item.key === wanted?.key);
    return listed || wanted && this.apart.has(part) ? null : local.chosen[part];
  }
  brokenPlayer({ parts: { player } }) {
    const chosen = player?.items?.find((item) => item.key === player.chosen?.key);
    return chosen !== undefined && this.parts.subs.isBroken("player", chosen);
  }
  seesEverything(room, local, now) {
    return now - this.since.at > BLIND_MS || PARTS.every((part) => !room.picked[part] || local.parts[part]);
  }
  revivePlayer(room, now) {
    const { crew, subs, log } = this.parts;
    const script = crew.playerOf(this.target(room));
    if (!script?.report?.failed)
      return;
    const player = script.of?.player ?? null;
    const key = player?.key ?? "";
    if (this.restarts.player !== key)
      this.restarts = { player: key, count: 0, at: -Infinity };
    const { count, at } = this.restarts;
    if (player && count >= RESTART_MS.length)
      subs.refuse("player", player);
    if (now - at < (RESTART_MS[count] ?? RESTART_LATER_MS))
      return;
    this.restarts = { player: key, count: count + 1, at: now };
    log("revive", { player: key, count: count + 1 });
    crew.tell(script, { k: "restart" });
    script.report = { ...script.report, failed: false };
  }
  watchPlayer(room, local, now) {
    const report = this.parts.crew.playerOf(this.target(room))?.report;
    const alive = report && (!report.started || report.works);
    if (!room.playing || this.matchedAt === null || alive)
      this.quietSince = now;
    const player = local.chosen.player;
    const patience = report?.position == null ? PLAYER_FAIL_MS : LOADING_FAIL_MS;
    if (!player || now - this.quietSince < patience)
      return;
    this.parts.log("player-failed", { key: player.key });
    this.parts.subs.playerFailed(player.key);
    this.quietSince = now;
  }
  now() {
    return this.parts.host.steady();
  }
}

// src/sync/extension/crew.ts
var MENU_LAG_MS = 1200;
var SIMILAR = 1.5;
var YOUNG_MS = 3000;

class Crew {
  host;
  scripts = new Map;
  sure = new Map;
  constructor(host) {
    this.host = host;
  }
  add(id, port) {
    const script = {
      id,
      port,
      top: false,
      since: this.host.steady(),
      film: undefined,
      hasMenu: false,
      menu: null,
      report: null,
      heardAt: 0,
      seen: 0,
      usedAt: -Infinity,
      of: null,
      before: null,
      bornAt: this.host.steady(),
      loadedAt: null,
      startedAt: null,
      lastOrder: ""
    };
    this.scripts.set(id, script);
    return script;
  }
  remove(script) {
    this.scripts.delete(script.id);
  }
  get all() {
    return [...this.scripts.values()];
  }
  get top() {
    return this.all.findLast((script) => script.top);
  }
  tell(script, message) {
    try {
      script.port.postMessage(message);
    } catch {}
  }
  hearMenu(script, look) {
    const before = script.menu?.player?.chosen;
    const player = look.player?.chosen;
    script.menu = look;
    if (before && player && before.key !== player.key) {
      for (const one of this.all)
        if (one !== script)
          one.menu = null;
    }
    for (const part of PARTS) {
      if (!look[part] || look[part].guess || this.sure.get(part) === this.top)
        continue;
      this.sure.set(part, this.top);
      if (this.tellers().some((other) => other.menu[part]?.guess))
        for (const one of this.all)
          one.of = null;
    }
  }
  switching(script, part, item) {
    const menu = script.menu?.[part];
    if (menu)
      this.hearMenu(script, { ...script.menu, settled: false, [part]: { ...menu, chosen: item } });
  }
  menu() {
    const part = (name) => this.ownerOf(name)?.menu[name] ?? null;
    const parts = { episode: part("episode"), dub: part("dub"), player: part("player") };
    const { episode, dub, player } = parts;
    const { top } = this;
    return {
      parts,
      chosen: { episode: episode?.chosen ?? null, dub: dub?.chosen ?? null, player: player?.chosen ?? null },
      settled: top !== undefined && (!top.hasMenu || top.menu !== null) && this.tellers().every((script) => script.menu.settled)
    };
  }
  ownerOf(part) {
    const known = this.tellers().filter((script) => script.menu[part]);
    const best = known.find((script) => !script.menu[part].guess);
    return best ?? (this.sure.get(part) === this.top ? undefined : known[0]);
  }
  tellers() {
    const { top } = this;
    const known = this.all.filter((script) => script.menu && (!script.top || script === top));
    return known.reverse().sort((a, b) => Number(b.top) - Number(a.top));
  }
  hearPlayer(script, report) {
    const now = this.host.steady();
    const isNew = script.report !== null && script.report.video !== report.video;
    if (isNew && script.loadedAt !== null) {
      const secondStep = script.before !== null && now - script.loadedAt < MENU_LAG_MS;
      if (!secondStep)
        script.before = script.of ?? script.before;
      script.of = null;
    }
    if (isNew) {
      script.bornAt = now;
      script.loadedAt = null;
    }
    if (report.duration !== null)
      script.loadedAt ??= now;
    script.report = report;
    script.heardAt = now;
    if (report.started)
      script.startedAt ??= now;
  }
  identify() {
    const local = this.menu();
    if (!local.settled)
      return;
    for (const script of this.all) {
      if (!script.report)
        continue;
      if (script.report.failed)
        script.of = local.chosen;
      if (script.of)
        continue;
      const sameEpisode = script.before?.episode && script.before.episode.key === local.chosen.episode?.key;
      if (sameEpisode && this.host.steady() - script.bornAt < MENU_LAG_MS)
        continue;
      script.of = local.chosen;
    }
  }
  episodeMoved(script) {
    if (this.host.steady() - script.bornAt < MENU_LAG_MS)
      script.of = null;
  }
  episodeMovedByPlayer() {
    for (const script of this.all)
      if (this.host.steady() - script.bornAt < YOUNG_MS)
        script.of = null;
  }
  adopt() {
    const players = this.all.filter((script) => script.report);
    if (players.length === 1)
      players[0].of = this.menu().chosen;
  }
  playerOf(target) {
    return mainOf(this.all.filter((script) => script.report && script.of && sameChoice(script.of, target)));
  }
  anyPlayer() {
    return mainOf(this.all.filter((script) => script.report));
  }
}
function mainOf(players) {
  const used = players.filter(({ usedAt }) => usedAt > -Infinity).sort((a, b) => b.usedAt - a.usedAt);
  if (used[0])
    return used[0];
  const place = ({ report }) => report.place;
  const biggest = Math.max(...players.map((player) => place(player).area));
  const big = players.filter((player) => place(player).area * SIMILAR >= biggest);
  return big.sort((a, b) => compareOrder(place(a).order, place(b).order))[0] ?? null;
}
function compareOrder(a, b) {
  const differs = a.findIndex((index, depth) => index !== b[depth]);
  return differs < 0 ? a.length - b.length : (a[differs] ?? 0) - (b[differs] ?? -1);
}

// src/sync/shared/protocol.ts
var PROTOCOL = 1;
var LIMITS = {
  people: 10,
  codeLength: 6,
  codeAlphabet: "23456789ABCDEFGHJKLMNPQRSTUVWXYZ",
  name: 40,
  seatKeyMin: 20,
  seatKeyMax: 80,
  key: 200,
  label: 200,
  url: 1000,
  messageBytes: 8192,
  messagesPerSecond: 20,
  messagesBurst: 60,
  positionSeconds: 86400,
  speedMin: 0.25,
  speedMax: 4,
  actAgeMs: 60000,
  snowballGapMs: 1500
};

// src/sync/shared/room.ts
var LATE_MS = 1000;
var PAUSE_NEAR_S = 0.5;
function runs(room) {
  return room.playing && room.wait === null;
}
function positionAt(room, now) {
  const passed = runs(room) ? Math.max(0, now - room.at) / 1000 * room.speed : 0;
  return clampPosition(room, room.position + passed);
}
function freeze(room, now) {
  return { ...room, position: positionAt(room, now), at: now };
}
function applyDeed(room, deed, by, pressedAt, now) {
  const at = Math.min(pressedAt, now);
  const moment = Math.max(at, now - LATE_MS, Math.min(room.at, now));
  switch (deed.do) {
    case "play": {
      if (at < room.last.play)
        return room;
      const next = stamp(room, "play", at);
      if (deed.go && room.wait)
        return { ...next, playing: true, wait: null, at: moment };
      return room.playing ? next : { ...next, playing: true, at: moment };
    }
    case "pause": {
      if (at < room.last.play)
        return room;
      const still = stamp(freeze(room, moment), "play", at);
      const near = runs(room) && deed.position !== null && Math.abs(deed.position - still.position) < PAUSE_NEAR_S;
      return { ...still, playing: false, position: near ? deed.position : still.position };
    }
    case "seek": {
      if (at < room.last.seek || deed.sel < room.episodeSel)
        return room;
      const next = { ...stamp(room, "seek", at), position: clampPosition(room, deed.to) };
      if (!room.playing)
        return { ...next, at: moment };
      if (!deed.loading || room.wait)
        return { ...next, at: Math.max(at, room.last.play) };
      return { ...next, at: now, wait: { for: "everyone", who: [{ id: by, why: "loading" }] } };
    }
    case "speed": {
      if (at < room.last.speed)
        return room;
      const value = Math.min(LIMITS.speedMax, Math.max(LIMITS.speedMin, deed.value));
      return { ...stamp(freeze(room, moment), "speed", at), speed: value };
    }
    case "pick": {
      if (at < room.last[deed.part])
        return room;
      const next = stamp(room, deed.part, at);
      if (deed.item.key === room.picked[deed.part]?.key)
        return next;
      return changeSelection(next, deed.part, deed.item, by, moment, now);
    }
    case "watch": {
      if (at < room.last.film)
        return room;
      const sel = room.sel + 1;
      return {
        ...room,
        last: { ...room.last, film: at, episode: at, dub: at, player: at, play: at, seek: at },
        film: deed.film,
        picked: deed.picked,
        sel,
        episodeSel: sel,
        author: by,
        settled: true,
        auto: false,
        playing: deed.playing,
        wait: null,
        position: Math.max(0, deed.position),
        at: moment,
        duration: deed.duration
      };
    }
    case "next": {
      if (deed.sel < room.episodeSel || deed.episode.key === room.picked.episode?.key)
        return room;
      return { ...changeSelection(room, "episode", deed.episode, by, now, now), auto: true };
    }
    case "settle": {
      if (deed.sel !== room.sel || by !== room.author || room.settled)
        return room;
      return { ...room, picked: { ...room.picked, ...known(deed.shown) }, settled: true };
    }
  }
}
function changeSelection(room, part, item, by, moment, now) {
  const sel = room.sel + 1;
  const newEpisode = part === "episode";
  return {
    ...room,
    picked: { ...room.picked, [part]: item },
    sel,
    author: by,
    settled: false,
    auto: false,
    episodeSel: newEpisode ? sel : room.episodeSel,
    position: newEpisode ? 0 : positionAt(room, moment),
    at: now,
    duration: newEpisode ? null : room.duration,
    wait: room.playing ? { for: "everyone", who: everyoneLoads(room) } : null
  };
}
function everyoneLoads(room) {
  return room.people.filter((person) => person.online).map((person) => ({ id: person.id, why: "loading" }));
}
function stamp(room, register, at) {
  return { ...room, last: { ...room.last, [register]: at } };
}
function known(shown) {
  return Object.fromEntries(Object.entries(shown).filter(([, item]) => item !== null));
}
function clampPosition(room, position) {
  return Math.min(Math.max(0, position), room.duration ?? LIMITS.positionSeconds);
}

// src/sync/extension/clock.ts
var KEEP_MS = 60000;
var TOLERANCE_MS = 30;

class ServerClock {
  offset = 0;
  rtt = null;
  samples = [];
  add(rtt, server, received) {
    const sample = { rtt, offset: server + rtt / 2 - received, at: received };
    const impossible = Math.abs(sample.offset - this.offset) > rtt / 2 + TOLERANCE_MS;
    if (impossible)
      this.samples = [];
    this.samples = [...this.samples, sample].filter((one) => received - one.at < KEEP_MS).slice(-30);
    const fastest = Math.min(...this.samples.map((one) => one.rtt));
    const good = this.samples.filter((one) => one.rtt <= fastest * 1.1 + 2);
    const offset = good.reduce((sum, one) => sum + one.offset, 0) / good.length;
    if (Math.abs(offset - this.offset) > 1)
      this.offset = offset;
    const recent = this.samples.slice(-5).map((one) => one.rtt).sort((a, b) => a - b);
    this.rtt = Math.round(recent[Math.floor(recent.length / 2)]);
  }
}

class JumpWatch {
  gap = null;
  jumped(now, steady) {
    const gap = now - steady;
    const jumped = this.gap !== null && Math.abs(gap - this.gap) > 100;
    this.gap = gap;
    return jumped;
  }
}

// src/sync/extension/link.ts
var SILENCE_MS = 1200;
var OPEN_LIMIT_MS = 4000;
var RETRY_MS2 = [0, 500, 700, 700, 1000, 1000, 1000, 1500];
var PATIENT_AFTER = 90;
var PATIENT_MS = 5000;
var PING_MS = 1000;
var PING_GAP_MS = 300;

class Link {
  host;
  open;
  on;
  socket = null;
  attempt = 0;
  asked = [];
  pingedAt = -Infinity;
  suspected = false;
  stopped = false;
  retry = () => {};
  beat = () => {};
  constructor(host, open, on) {
    this.host = host;
    this.open = open;
    this.on = on;
  }
  connect() {
    this.retry();
    if (this.stopped)
      return;
    const pause = this.attempt > PATIENT_AFTER ? PATIENT_MS : RETRY_MS2[this.attempt] ?? RETRY_MS2.at(-1);
    this.attempt++;
    this.retry = this.host.after(pause, () => {
      this.try();
      this.connect();
    });
  }
  send(message) {
    if (message.t === "hello" || message.t === "ping")
      this.asked.push({ c: message.c, at: this.host.steady() });
    this.socket?.send(JSON.stringify(message));
    if (message.t === "act" && this.host.steady() - this.pingedAt > PING_GAP_MS)
      this.ping();
  }
  check() {
    if (!this.socket)
      return;
    this.asked = [];
    this.ping();
    this.suspect();
  }
  stop() {
    this.stopped = true;
    this.retry();
    this.beat();
    this.socket?.close();
    this.socket = null;
  }
  try() {
    const socket = this.open();
    const expire = this.host.after(OPEN_LIMIT_MS, () => socket.close());
    socket.addEventListener("open", () => {
      expire();
      if (this.stopped || this.socket && !this.suspected)
        return socket.close();
      this.take(socket);
    });
    socket.addEventListener("message", (event) => {
      if (socket === this.socket)
        this.hear(JSON.parse(String(event.data)));
    });
    socket.addEventListener("close", () => {
      expire();
      this.lost(socket);
    });
  }
  take(socket) {
    if (this.socket) {
      const old = this.socket;
      this.socket = null;
      this.on.down();
      old.close();
    }
    this.socket = socket;
    this.asked = [];
    this.suspected = false;
    this.retry();
    this.on.open();
    this.pulse();
  }
  hear(message) {
    if (message.t === "pong" || message.t === "welcome") {
      const question = this.asked.find((one) => one.c === message.c);
      if (question) {
        this.on.clock(this.host.steady() - question.at, message.s);
        this.asked = this.asked.filter((one) => one.at > question.at);
      }
      if (message.t === "welcome" || this.suspected && !this.isLate())
        this.calm();
    }
    this.on.message(message);
  }
  suspect() {
    this.suspected = true;
    this.connect();
  }
  calm() {
    this.suspected = false;
    this.attempt = 0;
    this.retry();
  }
  isLate() {
    const oldest = this.asked[0];
    return oldest !== undefined && this.host.steady() - oldest.at > SILENCE_MS + 4 * (this.on.rtt() ?? 200);
  }
  ping() {
    this.pingedAt = this.host.steady();
    this.send({ t: "ping", c: this.host.now(), rtt: this.on.rtt() });
  }
  pulse() {
    this.beat();
    this.beat = this.host.after(250, () => {
      if (this.host.steady() - this.pingedAt >= (this.on.calm() ? 3 * PING_MS : PING_MS))
        this.ping();
      if (!this.suspected && this.isLate())
        this.suspect();
      this.pulse();
    });
  }
  lost(socket) {
    if (socket !== this.socket)
      return;
    this.socket = null;
    this.suspected = false;
    this.beat();
    this.on.down();
    this.connect();
  }
}

// src/sync/extension/member.ts
var GAP_MS = 100;

class Member {
  host;
  place;
  on;
  online = false;
  me = "";
  people = new Map;
  room = null;
  clock = new ServerClock;
  jumps = new JumpWatch;
  lostClock = false;
  link;
  sent = 0;
  flushedAt = -Infinity;
  flushing = () => {};
  snow = false;
  snowKnown = false;
  constructor(host, open, place, on) {
    this.host = host;
    this.place = place;
    this.on = on;
    this.link = new Link(host, open, {
      open: () => this.greet(),
      message: (message) => this.hear(message),
      down: () => {
        this.online = false;
        on.change();
      },
      clock: (rtt, server) => {
        this.clock.add(rtt, server, host.now());
        if (!this.lostClock)
          return;
        this.lostClock = false;
        this.trustedSince = host.steady();
        this.flush();
      },
      rtt: () => this.clock.rtt,
      calm: () => this.room?.playing === false
    });
    this.link.connect();
  }
  get code() {
    return this.place.room.do === "create" ? null : this.place.room.code;
  }
  get ping() {
    return this.online ? this.clock.rtt : null;
  }
  get offset() {
    return this.lostClock ? null : this.clock.offset;
  }
  actedAt = -Infinity;
  trustedSince = -Infinity;
  serverNow() {
    return this.toServer(this.host.now());
  }
  toServer(at) {
    return at + this.clock.offset;
  }
  view() {
    return this.room && this.place.pending.reduce((room, act) => {
      const at = this.toServer(act.at);
      return applyDeed(room, act.deed, this.me, at, at);
    }, this.room);
  }
  act(deed, at = this.host.now()) {
    const { place } = this;
    place.pending = place.pending.filter((old) => old.n <= this.sent || kind(old.deed) !== kind(deed));
    place.pending.push({ n: ++place.n, at, deed });
    this.actedAt = at;
    this.flush();
  }
  tell(status) {
    this.link.send(status);
  }
  rename(name) {
    this.place.name = name;
    this.link.send({ t: "name", name });
  }
  kick(id) {
    this.link.send({ t: "kick", id });
  }
  showSnowballs(on) {
    this.snow = on;
    this.tellSnow();
  }
  throwSnowball(to) {
    if (this.snowKnown)
      this.link.send({ t: "snowball", to });
  }
  leave() {
    this.link.send({ t: "leave" });
    this.stop();
  }
  stop() {
    this.flushing();
    this.link.stop();
  }
  watchClock() {
    if (this.jumps.jumped(this.host.now(), this.host.steady()))
      this.distrustClock();
  }
  distrustClock() {
    this.lostClock = true;
    this.actedAt = -Infinity;
    this.link.check();
  }
  takeBackup() {
    const room = this.view();
    if (!room?.film)
      return this.place.backup;
    const { film, picked, playing, speed } = room;
    return { film, picked, playing, speed, position: positionAt(room, this.serverNow()) };
  }
  greet() {
    const { room, key, name } = this.place;
    const ask = room.do === "return" ? { ...room, do: "return", backup: this.takeBackup() } : room;
    this.link.send({ t: "hello", v: PROTOCOL, name, key, c: this.host.now(), room: ask });
  }
  hear(message) {
    this.watchClock();
    switch (message.t) {
      case "welcome":
        this.enter(message);
        break;
      case "room":
        this.take(message.room, message.seen);
        break;
      case "people":
        this.people = new Map(message.list.map((one) => [one.id, one]));
        break;
      case "pong":
        break;
      case "snowball":
        return this.on.hit(this.room?.people.find((one) => one.id === message.from)?.name ?? "");
      case "bye":
        if (message.why === "busy" && this.place.room.do === "return")
          return;
        this.stop();
        return this.on.out(message.why);
    }
    this.on.change();
  }
  enter({ code, me, room, seen, snow = false }) {
    const { place } = this;
    place.room = { do: "return", code };
    const now = this.host.now();
    place.pending = place.pending.filter((act) => now - act.at < LIMITS.actAgeMs);
    this.me = me;
    this.online = true;
    this.room = null;
    this.sent = 0;
    this.flushedAt = -Infinity;
    this.take(room, seen);
    this.flush();
    this.snowKnown = snow;
    if (this.snow !== (room.people.find((one) => one.id === me)?.snow ?? false))
      this.tellSnow();
    this.on.entered();
  }
  tellSnow() {
    if (this.online && this.snowKnown)
      this.link.send({ t: "snow", on: this.snow });
  }
  take(room, seen) {
    this.place.pending = this.place.pending.filter((act) => act.n > seen);
    if (!this.room || room.rev > this.room.rev)
      this.room = room;
  }
  flush() {
    this.flushing();
    const waiting = this.place.pending.filter((act) => act.n > this.sent);
    if (!this.online || this.lostClock || waiting.length === 0)
      return;
    const early = Math.ceil(this.flushedAt + GAP_MS - this.host.steady());
    if (early > 0) {
      this.flushing = this.host.after(early, () => this.flush());
      return;
    }
    this.flushedAt = this.host.steady();
    this.sent = this.place.n;
    for (const { n, at, deed } of waiting)
      this.link.send({ t: "act", n, at: this.toServer(at), deed });
  }
}
function kind(deed) {
  if (deed.do === "pick")
    return `pick ${deed.part}`;
  return deed.do === "pause" ? "play" : deed.do;
}

// src/sync/extension/view.ts
function panelView(facts) {
  const { room, report, mode, film, declined, link, code, ping, gone } = facts;
  const other = room?.film && room.film.id !== film?.id ? room.film : null;
  const names = new Map(room?.people.map((person) => [person.id, person.name]));
  return {
    link,
    code,
    people: people(facts),
    watching: room?.film ? { film: room.film, picked: room.picked } : null,
    state: state(facts),
    drift: report?.drift == null ? null : round(report.drift, 100),
    ping,
    waitingFor: (room?.wait?.who ?? []).map(({ id, why }) => ({ id, why, name: names.get(id) ?? "" })),
    need: facts.need ?? (mode === "blocked" ? { what: "any-press" } : null),
    offer: other && other.id !== declined ? other : null,
    canShare: room !== null && film !== null && film.id !== room.film?.id,
    gone
  };
}
function people({ link, room, me, name, people, mode, report, ping, now }) {
  return (room?.people ?? []).map((person) => {
    if (person.id === me) {
      const position = report?.position ?? null;
      return { ...person, name, me: true, mode, position: position && round(position, 10), ping, snow: false };
    }
    const told = people.get(person.id);
    const position = told?.position ?? null;
    const passed = told?.mode === "moving" ? Math.max(0, now - told.at) / 1000 : 0;
    return {
      ...person,
      me: false,
      mode: told?.mode ?? null,
      position: position === null ? null : round(position + passed * (room?.speed ?? 1), 10),
      ping: told?.ping ?? null,
      snow: link === "online" && person.online && person.snow === true
    };
  });
}
function state({ room, mode, report, me, now }) {
  if (!room?.film)
    return "none";
  if (mode === "away" || mode === "ad")
    return mode;
  if (!room.playing)
    return "paused";
  if (room.duration !== null && positionAt(room, now) >= room.duration - 0.3)
    return "ended";
  if (room.wait?.who.some((one) => one.id !== me))
    return "waiting";
  if (mode !== "moving")
    return "loading";
  return Math.abs(report?.drift ?? 0) > 0.3 ? "catching" : "together";
}
function round(value, parts) {
  return Math.round(value * parts) / parts;
}

// src/sync/extension/tab.ts
var STEP_MS = 400;
var RELOAD_MS = 5000;
var JOIN_LIMIT_MS = 8000;
var STATUS_GAP_MS = 120;
var STATUS_MS = 2000;
var VIEW_MS = 1000;
var SAVE_MS = 5000;
var GATHER_MS = 700;
var EARLY_MS = 3000;

class Tab {
  parts;
  crew;
  member = null;
  subs = new Substitutes;
  chooser;
  film = null;
  filmLostAt = -Infinity;
  page = null;
  catalog = null;
  early = [];
  declined = null;
  gone = null;
  joining = null;
  sharing = null;
  leading = null;
  snow = false;
  sentStatus = { key: "", at: -Infinity };
  sentView = { key: "", text: "", at: -Infinity };
  saved = { key: "", at: -Infinity };
  timer = () => {};
  nextStepAt = Infinity;
  constructor(parts) {
    this.parts = parts;
    this.crew = new Crew(parts.host);
    this.chooser = this.newChooser();
  }
  restore(saved) {
    this.declined = saved.declined;
    this.subs = new Substitutes(saved.subs);
    this.enter(saved.place);
  }
  accept(id, port) {
    const script = this.crew.add(id, port);
    port.onMessage.addListener((message) => {
      if (message.k === "log")
        return this.parts.log(`${script.top ? "page" : "frame"}:${id}`, message.what, message.why);
      this.member?.watchClock();
      this.hear(script, message);
      this.step();
    });
    port.onDisconnect.addListener(() => {
      this.crew.remove(script);
      if (script.top && !this.crew.top)
        this.setFilm(null);
      this.step();
    });
  }
  close() {
    this.member?.leave();
    this.forget();
  }
  tellState(script) {
    const inRoom = this.member !== null;
    for (const one of script ? [script] : this.crew.all) {
      this.crew.tell(one, { k: "state", inRoom, log: this.parts.logging() });
    }
  }
  hear(script, message) {
    switch (message.k) {
      case "hello":
        script.top = message.top;
        script.hasMenu = message.menu;
        if (script.top)
          this.sentView = { key: "", text: "", at: -Infinity };
        return this.tellState(script);
      case "film":
        this.noticeCatalog(script, message.film);
        script.film = message.film;
        this.setFilm(message.film);
        return this.noticePage(script);
      case "menu": {
        const was = script.menu;
        const guessed = this.crew.menu();
        this.crew.hearMenu(script, message.look);
        const room = this.ownRoom();
        if (room)
          this.chooser.menuCleared(room, guessed);
        if (was && room)
          this.chooser.menuChanged(room, script, was, this.parts.host.now());
        return this.noticePage(script);
      }
      case "pick":
        return this.whenFilmIsKnown(() => this.picked(script, message.part, message.item, message.at));
      case "player":
        this.crew.hearPlayer(script, message.report);
        return this.chooser.hearPlayer(script);
      case "press":
        if (message.n <= script.seen)
          return;
        script.seen = message.n;
        script.usedAt = this.now();
        return this.whenFilmIsKnown(() => this.pressed(script, message.deed, message.at));
      case "gesture":
        this.chooser.touched();
        for (const one of this.crew.all)
          if (one.report?.mode === "blocked" && one !== script)
            this.crew.tell(one, { k: "gesture" });
        return;
      case "jump":
        return this.member?.distrustClock();
      case "snow":
        this.snow = message.on;
        return this.member?.showSnowballs(message.on);
      case "ask":
        this.answer(message.ask).then((answer) => {
          this.crew.tell(script, { k: "answer", id: message.id, answer });
          this.step();
        });
        return;
    }
  }
  setFilm(film) {
    this.film = film;
    this.filmLostAt = this.crew.top ? -Infinity : this.now();
    if (!this.crew.top)
      return;
    for (const { at, run } of this.early.splice(0))
      if (this.now() - at < EARLY_MS)
        run();
  }
  noticeCatalog(script, film) {
    const unsure = !film && !script.film;
    const returned = film !== null && film.id === this.page?.film && (!this.catalog || this.catalog === script);
    if (!unsure && !returned)
      this.page = null;
    this.catalog = unsure ? script : null;
  }
  noticePage(script) {
    const { film, menu } = script;
    const { page } = this;
    const address = menu?.episode?.fromAddress ? menu.episode.chosen : null;
    if (!address && page?.script === script)
      page.script = null;
    if (address && film && page?.script === script)
      page.address = address.key;
    else if (address && film) {
      this.page = { film: film.id, address: address.key, shown: address.key, script };
      const room = this.ownRoom();
      if (page && room && page.address !== address.key)
        this.chooser.pageOpened(room, page.shown, address, this.parts.host.now());
    }
    const shown = this.crew.menu().chosen.episode;
    if (shown && this.page && this.page.script === this.crew.top)
      this.page.shown = shown.key;
  }
  whenFilmIsKnown(run) {
    if (this.crew.top?.film !== undefined)
      run();
    else
      this.early.push({ at: this.now(), run });
  }
  picked(script, part, item, at) {
    const before = this.crew.menu().chosen;
    this.crew.switching(script, part, item);
    const room = this.member?.view();
    if (!room)
      return this.act({ do: "pick", part, item }, at);
    if (!room.film)
      return this.share(at);
    if (this.isOurFilm(room) && this.chooser.picked(room, part, item, before))
      this.act({ do: "pick", part, item }, at);
  }
  pressed(script, deed, at) {
    const room = this.member?.view();
    if (!room)
      return this.act(deed, at);
    if (!room.film)
      return deed.do === "play" ? this.share(at, true) : undefined;
    if (!this.isOurFilm(room))
      return;
    if (script.of === null || script === this.player(room) || deed.do === "play")
      this.act(deed, at);
  }
  act(deed, at) {
    this.member?.act(deed, at);
  }
  enter(place) {
    const { host, open } = this.parts;
    this.member = new Member(host, open, place, {
      change: () => this.step(),
      entered: () => {
        this.sentStatus.key = "";
        this.answerJoining({ ok: true });
        if (this.member.view().film === null)
          this.sharing ??= this.now();
      },
      out: (why) => this.exit(why),
      hit: (from) => this.crew.top && this.crew.tell(this.crew.top, { k: "snowball", from })
    });
    this.member.showSnowballs(this.snow);
    this.chooser = this.newChooser();
    this.tellState();
  }
  exit(why) {
    const { joining } = this;
    this.forget();
    if (joining)
      this.answerJoining({ ok: false, why: why === "kicked" || why === "replaced" || why === "rude" ? "busy" : why });
    else if (why === "kicked" || why === "no-room" || why === "version")
      this.gone = why;
    this.step();
  }
  forget() {
    this.member?.stop();
    this.member = null;
    this.subs = new Substitutes;
    this.chooser = this.newChooser();
    this.declined = this.sharing = this.leading = this.gone = null;
    this.saved.key = "";
    this.parts.save(null);
    this.tellState();
  }
  newChooser() {
    const { host } = this.parts;
    return new Chooser({
      host,
      crew: this.crew,
      subs: this.subs,
      me: () => this.member?.me ?? "",
      act: (deed, at) => this.act(deed, at),
      log: (what, why) => this.log(what, why)
    });
  }
  step() {
    this.timer();
    this.nextStepAt = Infinity;
    this.member?.watchClock();
    const room = this.member?.view() ?? null;
    if (room) {
      if (this.isOurFilm(room))
        this.chooser.step(room);
      this.lead(room);
      this.shareWhenReady(room);
      this.sendOrders();
      this.sendStatus();
      this.save();
      this.stepIn(STEP_MS);
    }
    this.sendView();
  }
  stepIn(ms) {
    const at = this.now() + ms;
    if (at >= this.nextStepAt)
      return;
    this.timer();
    this.nextStepAt = at;
    this.timer = this.parts.host.after(ms, () => this.step());
  }
  sendOrders() {
    const member = this.member;
    const room = member.view();
    const player = this.player(room);
    for (const script of this.crew.all) {
      if (!script.report)
        continue;
      const order = {
        room,
        me: member.me,
        seen: script.seen,
        offset: member.offset,
        follow: script === player,
        lead: this.leading === room.sel
      };
      const text = JSON.stringify(order);
      if (text !== script.lastOrder)
        this.crew.tell(script, { k: "order", order });
      else if (script.report.hidden)
        this.crew.tell(script, { k: "tick" });
      script.lastOrder = text;
    }
  }
  sendStatus() {
    const member = this.member;
    const room = member.view();
    if (!member.online || member.offset === null)
      return;
    const now = this.now();
    const player = this.player(room);
    const report = player?.report ?? null;
    if (player && (report.at < member.actedAt || player.heardAt < member.trustedSince))
      return;
    const mode = this.mode(room, report);
    const key = [room.sel, mode, report?.duration, room.wait && room.rev, member.place.n].join();
    const passed = now - this.sentStatus.at;
    if (passed < (key === this.sentStatus.key ? STATUS_MS : STATUS_GAP_MS)) {
      if (key !== this.sentStatus.key)
        this.stepIn(Math.ceil(STATUS_GAP_MS - passed));
      return;
    }
    this.sentStatus = { key, at: now };
    member.tell({
      t: "status",
      sel: room.sel,
      mode,
      position: report?.position ?? null,
      at: member.toServer(report?.at ?? this.parts.host.now()),
      duration: report?.duration ?? null
    });
  }
  mode(room, report) {
    if (room.film && !this.isOurFilm(room))
      return this.now() - this.filmLostAt < RELOAD_MS ? "loading" : "away";
    if (this.chooser.need)
      return "stuck";
    return report?.mode ?? "loading";
  }
  sendView() {
    const { top } = this.crew;
    if (!top)
      return;
    const view = this.view();
    const text = JSON.stringify(view);
    if (text === this.sentView.text)
      return;
    const key = JSON.stringify({ ...view, drift: null, people: view.people.map((person) => ({ ...person, position: null })) });
    const now = this.now();
    if (key === this.sentView.key && now - this.sentView.at < VIEW_MS)
      return;
    this.sentView = { key, text, at: now };
    this.crew.tell(top, { k: "view", view });
  }
  view() {
    const { member } = this;
    const room = member?.view() ?? null;
    const report = (room && this.player(room)?.report) ?? null;
    return panelView({
      link: !member ? "none" : member.online ? "online" : this.joining ? "connecting" : "lost",
      code: member?.code ?? null,
      room,
      me: member?.me ?? "",
      name: member?.place.name ?? "",
      people: member?.people ?? new Map,
      mode: room && this.mode(room, report),
      report,
      need: room && this.isOurFilm(room) ? this.chooser.need : null,
      ping: member?.ping ?? null,
      film: this.film,
      declined: this.declined,
      gone: this.gone,
      now: member?.serverNow() ?? 0
    });
  }
  save() {
    const { place } = this.member;
    const now = this.now();
    const subs = this.subs.save();
    const key = JSON.stringify([place.room, place.name, place.n, place.pending.length, subs, this.declined]);
    if (key === this.saved.key && now - this.saved.at < SAVE_MS)
      return;
    this.saved = { key, at: now };
    place.backup = this.member.takeBackup();
    this.parts.save({ place, subs, declined: this.declined });
  }
  async answer(ask) {
    const { member } = this;
    const room = member?.view() ?? null;
    switch (ask.do) {
      case "create":
        return this.join({ do: "create" }, ask.name);
      case "join":
        return this.join({ do: "join", code: ask.code }, ask.name);
      case "leave":
        member?.leave();
        this.answerJoining({ ok: false, why: "not-now" });
        this.forget();
        return { ok: true };
      case "rename":
        return this.may(member, () => member.rename(ask.name));
      case "kick":
        return this.may(room?.people.some((person) => person.id === ask.id), () => member.kick(ask.id));
      case "snowball":
        return this.may(room?.people.some((person) => person.id === ask.id && person.snow), () => member.throwSnowball(ask.id));
      case "share":
        return this.may(room && this.film && !this.isOurFilm(room), () => this.share(this.parts.host.now()));
      case "acceptOffer":
        return this.may(room?.film, () => this.crew.tell(this.crew.top, { k: "open", url: room.film.url }));
      case "declineOffer":
        return this.may(room?.film, () => this.declined = room.film.id);
    }
  }
  may(sense, run) {
    if (!sense)
      return { ok: false, why: "not-now" };
    run();
    return { ok: true };
  }
  join(room, name) {
    this.member?.leave();
    this.answerJoining({ ok: false, why: "not-now" });
    this.forget();
    return new Promise((resolve) => {
      const giveUp = this.parts.host.after(JOIN_LIMIT_MS, () => {
        this.forget();
        this.answerJoining({ ok: false, why: "offline" });
      });
      this.joining = (answer) => {
        giveUp();
        resolve(answer);
      };
      this.enter({ room, name, key: crypto.randomUUID(), n: 0, pending: [], backup: null });
    });
  }
  answerJoining(answer) {
    this.joining?.(answer);
    this.joining = null;
  }
  shareWhenReady(room) {
    if (this.sharing === null)
      return;
    const waited = this.now() - this.sharing;
    if (room.film || waited > 2 * GATHER_MS)
      this.sharing = null;
    else if (this.film && (this.crew.anyPlayer() || waited > GATHER_MS))
      this.share(this.parts.host.now());
  }
  share(at, pressedPlay = false) {
    if (!this.film)
      return;
    this.sharing = null;
    const { chosen } = this.crew.menu();
    const script = this.crew.anyPlayer();
    const report = script?.report;
    if (script)
      script.of = chosen;
    const known = report?.mode === "moving" || report?.mode === "still";
    const goes = report?.mode === "moving" || report?.mode === "ad" || report?.mode === "loading" && report.started;
    const playing = pressedPlay || goes;
    const passed = report?.mode === "moving" ? Math.max(0, at - report.at) / 1000 : 0;
    const position = (report?.position ?? 0) + passed;
    this.act({ do: "watch", film: this.film, picked: chosen, playing, position, duration: report?.duration ?? null }, at);
    if (!known)
      this.leading = this.member.view().sel;
  }
  lead(room) {
    if (this.leading === null)
      return;
    const report = this.player(room)?.report;
    if (this.leading !== room.sel)
      this.leading = null;
    if (this.leading === null || report?.mode !== "moving" || report.position === null)
      return;
    this.leading = null;
    if (Math.abs(report.position - room.position) < 3)
      return;
    this.log("lead", { to: Math.round(report.position) });
    this.act({ do: "seek", to: report.position, sel: room.sel, loading: false }, report.at);
  }
  player(room) {
    return this.isOurFilm(room) ? this.crew.playerOf(this.chooser.target(room)) : null;
  }
  ownRoom() {
    const room = this.member?.view();
    return room && this.isOurFilm(room) ? room : null;
  }
  isOurFilm(room) {
    return this.film !== null && this.film.id === room.film?.id;
  }
  log(what, why) {
    this.parts.log("tab", what, why);
  }
  now() {
    return this.parts.host.steady();
  }
}

// src/sync/extension/background.ts
var JOURNAL_KEY = "mirix:journal";
function startBackground(parts) {
  const { storage, host = browserHost } = parts;
  const open = () => parts.socket?.(parts.server) ?? new WebSocket(parts.server);
  const tabs = new Map;
  let scripts = 0;
  const journal = new JournalBook(false, (on) => {
    storage.set({ [JOURNAL_KEY]: on });
    for (const tab of tabs.values())
      tab.then((one) => one.tellState());
  });
  const journalReady = storage.get(JOURNAL_KEY).then((found) => {
    if (found[JOURNAL_KEY] === true)
      journal.enable(true);
  });
  const openTab = async (tabId) => {
    const key = keyOf(tabId);
    const tab = new Tab({
      host,
      open,
      save: (saved) => void (saved ? storage.set({ [key]: saved }) : storage.remove(key)),
      log: (who, what, why) => journal.write({ at: host.now(), tabId, who, what, why }),
      logging: () => journal.isOn
    });
    const [found] = await Promise.all([storage.get(key), journalReady]);
    const saved = found[key];
    if (saved)
      tab.restore(saved);
    return tab;
  };
  return {
    accept(port) {
      const tabId = port.sender?.tab?.id;
      if (tabId === undefined)
        return;
      const id = ++scripts;
      const hold = holdBack(port);
      if (!tabs.has(tabId))
        tabs.set(tabId, openTab(tabId));
      tabs.get(tabId).then((tab) => {
        tab.accept(id, hold.port);
        hold.release();
      });
    },
    tabClosed(tabId) {
      tabs.get(tabId)?.then((tab) => tab.close());
      tabs.delete(tabId);
      storage.remove(keyOf(tabId));
    },
    journal
  };
}
var keyOf = (tabId) => `mirix:tab:${tabId}`;
function holdBack(port) {
  const early = [];
  let deliver = (message) => void early.push(message);
  let isOpen = true;
  let onClose = () => void (isOpen = false);
  port.onMessage.addListener((message) => deliver(message));
  port.onDisconnect.addListener(() => onClose());
  const listeners = [];
  return {
    port: {
      name: port.name,
      sender: port.sender,
      postMessage: (message) => port.postMessage(message),
      disconnect: () => port.disconnect(),
      onMessage: { addListener: (listener) => void listeners.push(listener) },
      onDisconnect: { addListener: (listener) => void (onClose = listener) }
    },
    release() {
      deliver = (message) => listeners.forEach((listener) => listener(message));
      early.splice(0).forEach(deliver);
      if (!isOpen)
        onClose();
    }
  };
}

// src/background/config.ts
var SERVER = "wss://kino.mirix.tv/ws/v3";
var KINOPOISK_HOSTS = new Set(["hd.kinopoisk.ru", "www.kinopoisk.ru", "kinopoisk.ru"]);
var KINOPOISK_ORIGINS = Array.from(KINOPOISK_HOSTS, (h) => `https://${h}/*`);
var ALL_SITES_ORIGIN = "https://*/*";
var CONTENT_SCRIPT_FILES = ["dist/content.js"];
var SITE_SCRIPT_ID = "kino-generic";
var ACCESS_PAGE = "dist/onboarding.html";

// src/shared/platform.ts
function isGecko() {
  try {
    return chrome.runtime.getURL("").startsWith("moz-extension://");
  } catch {
    return false;
  }
}

// src/shared/lang.ts
var known2 = [chrome.i18n.getUILanguage(), ...navigator.languages];
var LANG = known2.some((name) => /^ru\b/iu.test(name)) ? "ru" : "en";

// src/words/en.ts
var en = {
  guest: "Guest",
  pill: "Mirix Together: click to open, drag to move",
  icon: {
    open: "Mirix Together: open the panel",
    allow: "Mirix Together: click to allow access to Kinopoisk"
  },
  status: {
    creating: "creating a room…",
    joining: "joining…",
    online: "in a room",
    lost: "reconnecting…",
    connecting: "returning…",
    out: "not in a room"
  },
  enter: {
    name: "Your name",
    create: "Create a room",
    code: "code",
    join: "Join",
    mute: "don’t show on this site",
    unmute: "show on this site again"
  },
  refused: {
    noRoom: "Room not found or expired",
    full: "The room is full",
    badCode: "A code has 6 characters, like QWE234",
    badName: "Enter your name",
    busy: ["Too many attempts", "wait a little"],
    version: ["The extension is out of date", "update it"],
    offline: ["The server is not responding", "try again"],
    notNow: ["Something went wrong", "try again"],
    kicked: "You were removed from the room",
    autoplay: ["The browser blocked autoplay", "click the player, then it will go on by itself"]
  },
  room: {
    copy: "Copy the code",
    copied: "copied!",
    notCopied: "failed",
    share: "send the code to a friend who has this extension",
    leave: "Leave the room",
    episode: (label) => label.replace(/^(.+) серия$/u, "Episode $1")
  },
  person: {
    you: "you",
    rename: "Change name",
    ping: "Ping to the server",
    ms: "ms",
    kick: (name) => `Remove ${name}`,
    state: {
      offline: "offline",
      away: "not at the player",
      other: "on another page",
      off: "video not started",
      pick: "choosing a video",
      ad: "ad break",
      buff: "loading the video",
      play: "watching",
      pause: "paused"
    }
  },
  newYear: {
    on: "Turn on the New Year look",
    off: "Turn off the New Year look",
    toss: "Throw a snowball",
    tossAt: (name) => `Throw a snowball at ${name}`,
    hit: (name) => `Snowball from ${name}`
  },
  ask: {
    title: "Please confirm",
    cancel: "Cancel",
    leaveTitle: "Leave the room?",
    leave: "Are you sure you want to leave the room?",
    leaveOk: "Leave",
    kick: (name) => `Remove ${name} from the room?`,
    kickOk: "Remove",
    mute: (site) => `Stop showing Mirix Together on ${site}? You can bring it back with the extension icon in the browser toolbar.`,
    muteOk: "Don’t show"
  },
  apart: {
    goTo: (site) => `Go to ${site}`,
    goHere: "Go to this video",
    left: "You opened another video",
    shareThis: "Watch this one together",
    back: "Back to the room",
    otherFilm: "The room is watching another video",
    friendWatches: (title) => `Your friend is watching: ${title}`,
    stay: "Stay here",
    shareMine: "Watch my video together",
    otherEpisode: "The room is watching another episode",
    roomWatches: (label) => `The room is watching: ${label}`,
    pickYourself: "could not switch by itself, choose this episode and dub in the player",
    noPlayer: ["No player has started", "try another player on the page"],
    noAccess: (site) => `No access to the player on ${site}`,
    allow: "click the Mirix Together icon in the browser toolbar and allow access, the page will reload",
    intro: ["An ad or an intro is playing", "sync starts together with the episode"]
  },
  sync: {
    waitAd: (name) => `waiting for ${name} to finish an ad`,
    waitLoading: (name) => `waiting for ${name} to load the video`,
    waitPress: (name) => `waiting for ${name} to click the player`,
    adLeft: (seconds) => `ad, ${seconds}s left, then sync goes on`,
    ad: "ad, then sync goes on",
    adInPlayer: "ad in the player, then sync goes on",
    syncing: "syncing…",
    bySpeed: (seconds) => `catching up by speed (${seconds}s)`,
    bySeek: "catching up by seeking…",
    noPage: "open a page with a video",
    noAccess: (site) => `no access to the player (${site})`,
    noVideo: "waiting for a video in the player…",
    offline: "offline, returning to the room…",
    yourChoice: "waiting for your choice in the player",
    yourPress: "waiting for you to click the player",
    loading: "loading the video…",
    alone: "only you are in the room now",
    together: "in sync",
    paused: "paused",
    drift: (state, seconds) => `${state} (±${seconds}s)`,
    ended: "the episode is over",
    otherVideo: "you are watching another video"
  },
  access: {
    page: "Mirix Together: access to sites",
    title: "One step left, allow access",
    why: "Firefox does not give extensions access to sites at installation, you confirm it yourself. Until then the watch party button will not appear on pages.",
    kinopoisk: "Allow on Kinopoisk",
    all: "Allow on all sites (anime, series)",
    whyAll: "“All sites” is needed where the player lives in a nested frame (animego, yummyanime and the like): its address is not known in advance.",
    checking: "Checking access…",
    allGiven: "Access to all sites is given, you can watch together anywhere.",
    kinopoiskGiven: "Access to Kinopoisk is given. Anime sites need access to all sites.",
    none: "No access yet, the extension stays silent on pages.",
    refused: "Access was not given, the extension will not work without it.",
    failed: (error) => `The request failed: ${error}`
  }
};

// src/words/ru.ts
var ru = {
  guest: "Гость",
  pill: "Mirix Together — открыть панель, перетащить за иконку",
  icon: {
    open: "Mirix Together — открыть панель",
    allow: "Mirix Together: нажми, чтобы разрешить доступ к Кинопоиску"
  },
  status: {
    creating: "создаю комнату…",
    joining: "вхожу…",
    online: "в комнате",
    lost: "переподключение…",
    connecting: "возвращаюсь…",
    out: "не в комнате"
  },
  enter: {
    name: "Твоё имя",
    create: "Создать комнату",
    code: "код",
    join: "Войти",
    mute: "не показывать на этом сайте",
    unmute: "снова показывать на этом сайте"
  },
  refused: {
    noRoom: "Комната не найдена или истекла",
    full: "Комната переполнена",
    badCode: "Код из 6 букв и цифр, например QWE234",
    badName: "Впиши имя",
    busy: ["Слишком часто", "подожди немного"],
    version: ["Расширение устарело", "обнови его"],
    offline: ["Сервер не отвечает", "попробуй ещё раз"],
    notNow: ["Что-то пошло не так", "попробуй ещё раз"],
    kicked: "Тебя исключили из комнаты",
    autoplay: ["Браузер заблокировал автозапуск", "нажми на плеер, дальше пойдёт само"]
  },
  room: {
    copy: "Скопировать код",
    copied: "скопировано!",
    notCopied: "не удалось",
    share: "отправь код другу — он вводит его в этом же расширении",
    leave: "Выйти из комнаты",
    episode: (label) => label
  },
  person: {
    you: "ты",
    rename: "Сменить имя",
    ping: "Пинг до сервера",
    ms: "мс",
    kick: (name) => `Исключить ${name}`,
    state: {
      offline: "нет связи",
      away: "не у плеера",
      other: "на другой странице",
      off: "видео не запущено",
      pick: "выбирает видео",
      ad: "реклама",
      buff: "грузит видео",
      play: "смотрит",
      pause: "на паузе"
    }
  },
  newYear: {
    on: "Включить новогодний вид",
    off: "Выключить новогодний вид",
    toss: "Бросить снежок",
    tossAt: (name) => `Бросить снежок, ${name}`,
    hit: (name) => `${name} кидает снежок`
  },
  ask: {
    title: "Предупреждение",
    cancel: "Отмена",
    leaveTitle: "Выйти из комнаты?",
    leave: "Вы уверены, что хотите покинуть комнату?",
    leaveOk: "Покинуть",
    kick: (name) => `Вы уверены, что хотите исключить участника ${name}?`,
    kickOk: "Исключить",
    mute: (site) => `Больше не показывать Mirix Together на ${site}? Вернуть можно иконкой расширения в панели браузера.`,
    muteOk: "Не показывать"
  },
  apart: {
    goTo: (site) => `Перейти на ${site}`,
    goHere: "Перейти к этому видео",
    left: "Ты открыл другое видео",
    shareThis: "Смотреть это вместе",
    back: "Вернуться к комнате",
    otherFilm: "В комнате смотрят другое видео",
    friendWatches: (title) => `Друг смотрит: ${title}`,
    stay: "Остаться здесь",
    shareMine: "Смотреть моё видео вместе",
    otherEpisode: "В комнате смотрят другую серию",
    roomWatches: (label) => `В комнате смотрят: ${label}`,
    pickYourself: "не смог переключить сам — выбери эту серию и озвучку в плеере вручную",
    noPlayer: ["Ни один плеер не запустился", "попробуй выбрать другой плеер на странице вручную"],
    noAccess: (site) => `Плеер на ${site} — нет доступа`,
    allow: "нажми иконку Mirix Together в панели Chrome (справа от адресной строки) и разреши доступ — страница перезагрузится",
    intro: ["Идёт реклама или заставка", "синхронизация включится, как только пойдёт серия"]
  },
  sync: {
    waitAd: (name) => `ждём, пока ${name} досмотрит рекламу`,
    waitLoading: (name) => `ждём, пока ${name} догрузит видео`,
    waitPress: (name) => `ждём, пока ${name} нажмёт на плеер`,
    adLeft: (seconds) => `реклама, ещё ${seconds}с — синхра продолжится после неё`,
    ad: "реклама — синхра продолжится после неё",
    adInPlayer: "реклама в плеере — синхра продолжится после неё",
    syncing: "синхронизируюсь…",
    bySpeed: (seconds) => `подтягиваю скоростью (${seconds}с)`,
    bySeek: "догоняю перемоткой…",
    noPage: "открой страницу с видео",
    noAccess: (site) => `нет доступа к плееру (${site})`,
    noVideo: "жду видео в плеере…",
    offline: "нет связи, возвращаюсь в комнату…",
    yourChoice: "жду твой выбор в плеере",
    yourPress: "жду нажатия на плеер",
    loading: "грузится видео…",
    alone: "сейчас в комнате только ты",
    together: "синхронно",
    paused: "пауза",
    drift: (state, seconds) => `${state} (±${seconds}с)`,
    ended: "серия закончилась",
    otherVideo: "ты смотришь другое видео"
  },
  access: {
    page: "Mirix Together — доступ к сайтам",
    title: "Осталось разрешить доступ",
    why: "Firefox не выдаёт расширениям доступ к сайтам при установке — его подтверждает человек. Пока доступа нет, кнопка совместного просмотра на странице не появится.",
    kinopoisk: "Разрешить на Кинопоиске",
    all: "Разрешить на всех сайтах (аниме, сериалы)",
    whyAll: "«Все сайты» нужны для площадок, где плеер лежит во вложенном фрейме (animego, yummyanime и подобные): их адреса заранее не известны.",
    checking: "Проверяю текущий доступ…",
    allGiven: "Доступ выдан на все сайты — можно смотреть вместе где угодно.",
    kinopoiskGiven: "Доступ к Кинопоиску выдан. Для аниме-сайтов нужен доступ ко всем сайтам.",
    none: "Доступа пока нет — расширение на страницах молчит.",
    refused: "Доступ не выдан — без него расширение работать не будет.",
    failed: (error) => `Запрос не прошёл: ${error}`
  }
};

// src/words/index.ts
var ALL = { ru, en };
var words = ALL[LANG];

// src/background/permissions/site-access.ts
class SiteAccess {
  #grantedOrigins = new Set;
  #syncQueue = Promise.resolve();
  start() {
    this.#refreshGrantedOrigins();
    chrome.permissions.onAdded.addListener(() => {
      this.#refreshGrantedOrigins();
      this.registerSiteScripts();
    });
    chrome.permissions.onRemoved.addListener(() => {
      this.#refreshGrantedOrigins();
      this.registerSiteScripts();
    });
    this.registerSiteScripts();
  }
  async openAccessPageIfNeeded() {
    if (!isGecko())
      return;
    try {
      const granted = await chrome.permissions.getAll();
      const origins = new Set(granted.origins ?? []);
      if (origins.has(ALL_SITES_ORIGIN))
        return;
      if (KINOPOISK_ORIGINS.every((o) => origins.has(o)))
        return;
    } catch {
      return;
    }
    this.#openAccessPage();
  }
  #openAccessPage(from) {
    const query = from === undefined ? "" : `?tab=${from}`;
    chrome.tabs.create({ url: chrome.runtime.getURL(ACCESS_PAGE) + query }).catch(() => {});
  }
  hasOrigins(list) {
    if (this.#grantedOrigins.has(ALL_SITES_ORIGIN))
      return true;
    return list.every((o) => this.#grantedOrigins.has(o));
  }
  #refreshAccessBadge() {
    if (this.hasOrigins(KINOPOISK_ORIGINS)) {
      chrome.action.setBadgeText({ text: "" });
      chrome.action.setTitle({ title: words.icon.open });
    } else {
      chrome.action.setBadgeText({ text: "!" });
      chrome.action.setBadgeBackgroundColor({ color: "#ff4d4d" });
      chrome.action.setTitle({ title: words.icon.allow });
    }
  }
  #refreshGrantedOrigins() {
    chrome.permissions.getAll((p) => {
      this.#grantedOrigins = new Set(p.origins ?? []);
      this.#refreshAccessBadge();
    });
  }
  registerSiteScripts() {
    this.#syncQueue = this.#syncQueue.catch(() => {}).then(() => this.#syncScripts());
    return this.#syncQueue;
  }
  async #syncScripts() {
    let allowed = false;
    try {
      const granted = await chrome.permissions.getAll();
      allowed = (granted.origins ?? []).includes(ALL_SITES_ORIGIN);
    } catch {
      return;
    }
    let registered = false;
    if (typeof chrome.scripting.getRegisteredContentScripts === "function") {
      try {
        const list = await chrome.scripting.getRegisteredContentScripts({ ids: [SITE_SCRIPT_ID] });
        registered = list.length > 0;
      } catch {
        registered = false;
      }
    }
    if (allowed && !registered) {
      try {
        await chrome.scripting.registerContentScripts([{
          id: SITE_SCRIPT_ID,
          matches: [ALL_SITES_ORIGIN],
          allFrames: true,
          js: CONTENT_SCRIPT_FILES,
          runAt: "document_end"
        }]);
      } catch (e) {
        console.info("[KinoTogether] registerContentScripts failed:", e);
      }
      return;
    }
    if (!allowed && registered) {
      try {
        await chrome.scripting.unregisterContentScripts({ ids: [SITE_SCRIPT_ID] });
      } catch {}
    }
  }
  #httpsHost(rawUrl) {
    try {
      const url = new URL(rawUrl);
      return url.protocol === "https:" ? url.hostname : null;
    } catch {
      return null;
    }
  }
  #wantedOrigins(host) {
    const isKinopoisk = KINOPOISK_HOSTS.has(host);
    return isKinopoisk && !this.#grantedOrigins.has(ALL_SITES_ORIGIN) ? KINOPOISK_ORIGINS : [ALL_SITES_ORIGIN];
  }
  #inject(tabId) {
    chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: CONTENT_SCRIPT_FILES
    }).then(() => {
      chrome.tabs.sendMessage(tabId, { evt: "toggle-panel" }).catch(() => {});
    }).catch(() => {});
  }
  handleActionClick(tab) {
    if (tab.id === undefined || !tab.url)
      return;
    const host = this.#httpsHost(tab.url);
    if (host === null)
      return;
    const tabId = tab.id;
    const wanted = this.#wantedOrigins(host);
    if (this.hasOrigins(wanted)) {
      this.#inject(tabId);
      return;
    }
    if (isGecko()) {
      this.#openAccessPage(tabId);
      return;
    }
    chrome.permissions.request({ origins: wanted }, (granted) => {
      chrome.runtime.lastError;
      this.#refreshGrantedOrigins();
      if (!granted) {
        this.#inject(tabId);
        return;
      }
      this.registerSiteScripts().then(() => chrome.tabs.reload(tabId));
    });
  }
}

// src/shared/tab-messages.ts
var isRecord = (value) => typeof value === "object" && value !== null;

// src/background/relay.ts
function startRelay() {
  chrome.runtime.onMessage.addListener((message, sender, answer) => {
    const tabId = sender.tab?.id;
    if (tabId === undefined || !isRecord(message))
      return;
    if (message.from === "top" && message.ask === "access") {
      chrome.permissions.contains({ origins: [ALL_SITES_ORIGIN] }).then(answer, () => answer(false));
      return true;
    }
    if (message.from === "frame" && sender.frameId !== undefined) {
      send(tabId, { to: "top", frameId: sender.frameId, body: message.body }, 0);
    }
    if (message.from === "top")
      send(tabId, { to: "frames" });
  });
}
function send(tabId, message, frameId) {
  const options = frameId === undefined ? {} : { frameId };
  chrome.tabs.sendMessage(tabId, message, options).catch(() => {});
}

// src/background/index.ts
var sync = startBackground({ server: SERVER, storage: chrome.storage.session });
var siteAccess = new SiteAccess;
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === "mirix")
    sync.accept(port);
});
chrome.tabs.onRemoved.addListener((tabId) => sync.tabClosed(tabId));
chrome.runtime.onInstalled.addListener((details) => {
  siteAccess.registerSiteScripts();
  if (details.reason === "install")
    siteAccess.openAccessPageIfNeeded();
});
chrome.runtime.onStartup.addListener(() => void siteAccess.registerSiteScripts());
chrome.action.onClicked.addListener((tab) => siteAccess.handleActionClick(tab));
siteAccess.start();
startRelay();
