(() => {
  // src/background/config.ts
  var KINOPOISK_HOSTS = new Set(["hd.kinopoisk.ru", "www.kinopoisk.ru", "kinopoisk.ru"]);
  var KINOPOISK_ORIGINS = Array.from(KINOPOISK_HOSTS, (h) => `https://${h}/*`);
  var ALL_SITES_ORIGIN = "https://*/*";
  var SITE_SCRIPT_ID = "kino-generic";

  // src/onboarding/index.ts
  var state = document.getElementById("state");
  var grantKp = document.getElementById("grant-kp");
  var grantAll = document.getElementById("grant-all");
  var logo = document.getElementById("logo");
  logo.src = chrome.runtime.getURL("icons/icon128.png");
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
      show("Доступ выдан на все сайты — можно смотреть вместе где угодно.", "ok");
      grantKp.disabled = true;
      grantAll.disabled = true;
      return;
    }
    if (hadKinopoisk) {
      show("Доступ к Кинопоиску выдан. Для аниме-сайтов нужен доступ ко всем сайтам.", "ok");
      grantKp.disabled = true;
      return;
    }
    show("Доступа пока нет — расширение на страницах молчит.", "warn");
  }
  function ask(button, origins) {
    button.addEventListener("click", () => {
      let request;
      try {
        request = chrome.permissions.request({ origins });
      } catch (e) {
        show(`Запрос не прошёл: ${String(e)}`, "warn");
        return;
      }
      request.then(async (ok) => {
        if (!ok) {
          show("Доступ не выдан — без него расширение работать не будет.", "warn");
          return;
        }
        await reloadWatchTabs();
        await refresh();
      }).catch((e) => show(`Запрос не прошёл: ${String(e)}`, "warn"));
    });
  }
  ask(grantKp, KINOPOISK_ORIGINS);
  ask(grantAll, [ALL_SITES_ORIGIN]);
  refresh();
})();
