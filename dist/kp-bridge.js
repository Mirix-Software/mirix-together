(() => {
  // src/shared/site-events.ts
  var SITE_PLAY_EVENT = "mirix-play";
  var SITE_PAUSE_EVENT = "mirix-pause";

  // src/kp-bridge/index.ts
  var ATTR = "mirixFragments";
  var POLL_MS = 1000;
  var ANCHORS = [
    '[data-tid$="rollView"] button',
    '[data-tid="MoviePlayerControlPanel"]',
    '[data-tid="Timeline"]',
    '[data-tid="EpisodePlayerView"]'
  ];
  var MAX_DEPTH = 40;
  function fiberOf(node) {
    for (const key of Object.keys(node)) {
      if (key.startsWith("__reactFiber$"))
        return node[key];
    }
    return null;
  }
  function isRecord(value) {
    return typeof value === "object" && value !== null;
  }
  function readFragments(value) {
    if (!Array.isArray(value))
      return null;
    const out = [];
    for (const item of value) {
      if (!isRecord(item))
        continue;
      const { type, startTime, endTime } = item;
      if (typeof type !== "string")
        continue;
      if (typeof startTime !== "number" || typeof endTime !== "number")
        continue;
      if (!Number.isFinite(startTime) || !Number.isFinite(endTime))
        continue;
      out.push({ type, startTime, endTime });
    }
    return out.length > 0 ? out : null;
  }
  function fragmentsFrom(node) {
    let fiber = fiberOf(node);
    for (let depth = 0;depth < MAX_DEPTH && isRecord(fiber); depth += 1) {
      const props = fiber.memoizedProps ?? fiber.pendingProps;
      if (isRecord(props)) {
        const found = readFragments(props.skippableFragments);
        if (found !== null)
          return found;
      }
      fiber = fiber.return;
    }
    return null;
  }
  function collect() {
    for (const selector of ANCHORS) {
      for (const node of document.querySelectorAll(selector)) {
        try {
          const found = fragmentsFrom(node);
          if (found !== null)
            return found;
        } catch {}
      }
    }
    return null;
  }
  function publish() {
    let payload = null;
    try {
      const fragments = collect();
      if (fragments !== null)
        payload = JSON.stringify(fragments);
    } catch {
      payload = null;
    }
    const root = document.documentElement;
    if (payload === null)
      delete root.dataset[ATTR];
    else if (root.dataset[ATTR] !== payload)
      root.dataset[ATTR] = payload;
  }
  publish();
  setInterval(publish, POLL_MS);
  document.addEventListener(SITE_PAUSE_EVENT, (e) => {
    if (e.target instanceof HTMLVideoElement)
      e.target.pause();
  }, true);
  document.addEventListener(SITE_PLAY_EVENT, (e) => {
    if (e.target instanceof HTMLVideoElement)
      e.target.play().catch(() => {});
  }, true);
})();
