(function () {
  if (window.__dlsiteAudioHelperHooked) return;
  window.__dlsiteAudioHelperHooked = true;

  const mediaSet = new Set();
  let lastActiveMedia = null;

  function registerMedia(media) {
    if (media instanceof HTMLMediaElement) {
      mediaSet.add(media);
      lastActiveMedia = media;
    }
  }

  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    registerMedia(this);
    return origPlay.apply(this, args);
  };

  const origPause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.pause = function (...args) {
    registerMedia(this);
    return origPause.apply(this, args);
  };

  const currentTimeDesc = Object.getOwnPropertyDescriptor(
    HTMLMediaElement.prototype,
    "currentTime"
  );
  if (currentTimeDesc && currentTimeDesc.get && currentTimeDesc.set) {
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
      configurable: true,
      enumerable: true,
      get() {
        registerMedia(this);
        return currentTimeDesc.get.call(this);
      },
      set(val) {
        registerMedia(this);
        return currentTimeDesc.set.call(this, val);
      },
    });
  }

  const OrigAudio = window.Audio;
  if (typeof OrigAudio === "function") {
    const WrappedAudio = function (...args) {
      const instance = new OrigAudio(...args);
      registerMedia(instance);
      return instance;
    };
    WrappedAudio.prototype = OrigAudio.prototype;
    Object.setPrototypeOf(WrappedAudio, OrigAudio);
    window.Audio = WrappedAudio;
  }

  function getActiveMedia() {
    for (const el of document.querySelectorAll("audio, video")) {
      mediaSet.add(el);
    }
    if (lastActiveMedia && !lastActiveMedia.paused && lastActiveMedia.readyState > 0) {
      return lastActiveMedia;
    }
    for (const m of mediaSet) {
      if (!m.paused && m.readyState > 0) {
        lastActiveMedia = m;
        return m;
      }
    }
    if (lastActiveMedia && (lastActiveMedia.readyState > 0 || lastActiveMedia.src)) {
      return lastActiveMedia;
    }
    for (const m of mediaSet) {
      if (m.readyState > 0 || m.src) {
        return m;
      }
    }
    return null;
  }

  window.addEventListener("dlsite-helper:seek", (e) => {
    const targetSec = typeof e.detail === "number" ? e.detail : Number(e.detail);
    if (!Number.isFinite(targetSec)) return;

    const media = getActiveMedia();
    if (media) {
      const max = Number.isFinite(media.duration) ? media.duration : Infinity;
      const clamped = Math.min(Math.max(0, targetSec), max);
      if (currentTimeDesc && currentTimeDesc.set) {
        currentTimeDesc.set.call(media, clamped);
      } else {
        media.currentTime = clamped;
      }
    }
  });

  window.addEventListener("dlsite-helper:volume", (e) => {
    const targetVol = typeof e.detail === "number" ? e.detail : Number(e.detail);
    if (!Number.isFinite(targetVol)) return;

    const clamped = Math.min(1, Math.max(0, targetVol));
    const media = getActiveMedia();
    if (media) {
      if (media.muted && clamped > 0) {
        media.muted = false;
      }
      media.volume = clamped;
    }
  });

  window.addEventListener("dlsite-helper:pause", () => {
    const media = getActiveMedia();
    if (media && !media.paused) {
      origPause.call(media);
    }
    for (const m of mediaSet) {
      if (!m.paused) {
        origPause.call(m);
      }
    }
  });
})();
