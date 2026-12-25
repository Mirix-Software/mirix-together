(() => {
  // src/background/config.ts
  var KINOPOISK_HOSTS = new Set(["hd.kinopoisk.ru", "www.kinopoisk.ru", "kinopoisk.ru"]);
  var KINOPOISK_ORIGINS = Array.from(KINOPOISK_HOSTS, (h) => `https://${h}/*`);
  var ALL_SITES_ORIGIN = "https://*/*";
  var SITE_SCRIPT_ID = "kino-generic";

  // src/shared/lang.ts
  var known = [chrome.i18n.getUILanguage(), ...navigator.languages];
  var LANG = known.some((name) => /^ru\b/iu.test(name)) ? "ru" : "en";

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

  // src/onboarding/index.ts
  var state = document.getElementById("state");
  var grantKp = document.getElementById("grant-kp");
  var grantAll = document.getElementById("grant-all");
  var logo = document.getElementById("logo");
  logo.src = chrome.runtime.getURL("icons/icon128.png");
  var { access } = words;
  document.documentElement.lang = LANG;
  document.title = access.page;
  document.getElementById("title").textContent = access.title;
  document.getElementById("why").textContent = access.why;
  document.getElementById("why-all").textContent = access.whyAll;
  grantKp.textContent = access.kinopoisk;
  grantAll.textContent = access.all;
  state.textContent = access.checking;
  async function granted() {
    try {
      const all = await chrome.permissions.getAll();
      return new Set(all.origins ?? []);
    } catch {
      return new Set;
    }
  }
  async function siteScriptReady() {
    for (let i = 0;i < 20; i += 1) {
      if ((await chrome.scripting.getRegisteredContentScripts({ ids: [SITE_SCRIPT_ID] })).length > 0)
        return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  var hadKinopoisk = false;
  async function reloadWatchTabs() {
    const ids = new Set;
    try {
      if (!hadKinopoisk) {
        const tabs = await chrome.tabs.query({ url: ["https://*.kinopoisk.ru/*", "https://kinopoisk.ru/*"] });
        for (const { id } of tabs)
          if (id !== undefined)
            ids.add(id);
      }
      const from = Number(new URLSearchParams(location.search).get("tab"));
      if (from > 0 && (await granted()).has(ALL_SITES_ORIGIN)) {
        await siteScriptReady();
        ids.add(from);
      }
      for (const id of ids)
        chrome.tabs.reload(id).catch(() => {});
    } catch {}
  }
  function show(text, cls) {
    state.textContent = text;
    state.className = `state ${cls}`.trim();
  }
  async function refresh() {
    const origins = await granted();
    hadKinopoisk = origins.has(ALL_SITES_ORIGIN) || KINOPOISK_ORIGINS.every((o) => origins.has(o));
    if (origins.has(ALL_SITES_ORIGIN)) {
      show(access.allGiven, "ok");
      grantKp.disabled = true;
      grantAll.disabled = true;
      return;
    }
    if (hadKinopoisk) {
      show(access.kinopoiskGiven, "ok");
      grantKp.disabled = true;
      return;
    }
    show(access.none, "warn");
  }
  function ask(button, origins) {
    button.addEventListener("click", () => {
      let request;
      try {
        request = chrome.permissions.request({ origins });
      } catch (e) {
        show(access.failed(String(e)), "warn");
        return;
      }
      request.then(async (ok) => {
        if (!ok) {
          show(access.refused, "warn");
          return;
        }
        await reloadWatchTabs();
        await refresh();
      }).catch((e) => show(access.failed(String(e)), "warn"));
    });
  }
  ask(grantKp, KINOPOISK_ORIGINS);
  ask(grantAll, [ALL_SITES_ORIGIN]);
  refresh();
})();
