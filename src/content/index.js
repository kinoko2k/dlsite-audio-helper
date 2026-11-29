(async function () {
  const api = globalThis.extApi || (typeof browser !== "undefined" ? browser : chrome);

  const DEFAULT_SETTINGS = {
    enabled: true,
    hideCircleWorksList: false,
    maskPlayPageTitle: false,
    sleepTimerEndTime: null,
  };

  let settings = await api.storage.local.get(DEFAULT_SETTINGS);

  api.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    for (const [key, { newValue }] of Object.entries(changes)) {
      settings[key] = newValue;
    }
    console.log("[DLsite Audio Helper] 設定を読み込みました。", settings);
    if (settings.enabled) {
      enhanceCircleAndWorkLinks();
      setupAbRepeatUI();
      setupScrollToTopButton();
      setupSleepTimerUI();
      applyCircleWorksListVisibility();
      applyPlayPageTitleMask();
    } else {
      resetAbRepeat();
      removeScrollToTopButton();
      removeSleepTimerUI();
      applyCircleWorksListVisibility();
      applyPlayPageTitleMask();
    }
    updateSleepTimerBadge();
  });
  function isEditableElement(target) {
    if (!target || !(target instanceof Element)) return false;
    const tagName = target.tagName.toUpperCase();
    if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT") {
      if (tagName === "INPUT") {
        const type = (target.getAttribute("type") || "text").toLowerCase();
        const nonTextTypes = ["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"];
        return !nonTextTypes.includes(type);
      }
      return true;
    }
    return target.isContentEditable;
  }

  /**
   * DLsite Play の 10秒戻し / 10秒送り ボタンを探してクリックする
   * 矢印キーで反応
   */
  function clickSeekButton(direction) {
    const selector =
      direction === "backward"
        ? 'button[class*="_seekBackwardButton_"]'
        : 'button[class*="_seekForwardButton_"]';

    const button = document.querySelector(selector);
    if (button && !button.disabled) {
      button.click();
      return true;
    }
    return false;
  }

  /**
   * 音量スライダーを上下キーで動作させる
   */
  function adjustVolume(direction) {
    const volumeRoot = document.querySelector('div[role="group"][aria-label="音量"]');
    if (!volumeRoot) return false;

    const rangeInput = volumeRoot.querySelector('input[type="range"]');
    const trackEl = volumeRoot.querySelector('div[class*="_track_"]');
    const controlEl = volumeRoot.querySelector('div[class*="_control_"]') || trackEl;
    const indicatorEl = volumeRoot.querySelector('div[class*="_indicator_"]');
    const thumbEl = volumeRoot.querySelector('div[class*="_thumb_"]');
    if (!rangeInput) return false;

    const ariaNow = parseFloat(rangeInput.getAttribute("aria-valuenow") ?? "");
    const valNow = parseFloat(rangeInput.value ?? "1");
    const current = Number.isFinite(ariaNow) ? ariaNow : Number.isFinite(valNow) ? valNow : 1;

    const step = 0.05;
    const delta = direction === "up" ? step : -step;
    const nextVol = Math.round(Math.min(1, Math.max(0, current + delta)) * 100) / 100;

    window.dispatchEvent(
      new CustomEvent("dlsite-helper:volume", {
        detail: nextVol,
      })
    );

    const rect = trackEl ? trackEl.getBoundingClientRect() : null;
    if (controlEl && rect && rect.width > 0) {
      const clientX = rect.left + rect.width * nextVol;
      const clientY = rect.top + rect.height / 2;
      const commonInit = {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        clientX,
        clientY,
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
        button: 0,
      };
      controlEl.dispatchEvent(new PointerEvent("pointerdown", { ...commonInit, buttons: 1 }));
      controlEl.dispatchEvent(new PointerEvent("pointerup", { ...commonInit, buttons: 0 }));
    }

    const pct = `${nextVol * 100}%`;
    rangeInput.setAttribute("aria-valuenow", String(nextVol));
    rangeInput.value = String(nextVol);
    if (indicatorEl) indicatorEl.style.width = pct;
    if (thumbEl) thumbEl.style.insetInlineStart = pct;

    return true;
  }

  /**
   * 矢印キーを反応させる
   */
  window.addEventListener(
    "keydown",
    (event) => {
      if (!settings.enabled) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      if (isEditableElement(event.target)) return;

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const direction = event.key === "ArrowLeft" ? "backward" : "forward";
        if (clickSeekButton(direction)) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }

      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        const direction = event.key === "ArrowUp" ? "up" : "down";
        if (adjustVolume(direction)) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
    },
    true
  );

  /**
   * 開いてるURLから作品IDを抽出する
   */
  function getWorkIdFromLocation() {
    const match = location.pathname.match(/\/work\/([A-Z]{2}\d+)/i);
    return match ? match[1].toUpperCase() : null;
  }

  function replaceAnchorLabelText(anchor, newText) {
    for (const node of anchor.childNodes) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0) {
        node.textContent = newText;
        return;
      }
    }
    anchor.prepend(document.createTextNode(newText));
  }

  /**
   * 分かりづらい文字を変更
   */
  function enhanceCircleAndWorkLinks() {
    if (!settings.enabled || location.hostname !== "play.dlsite.com") return;

    const circleLinks = document.querySelectorAll(
      'a[class*="_makerSubLink_"]:not([data-dlsite-helper-work-link]), a[href*="/circle/profile/=/maker_id/"]:not([data-dlsite-helper-work-link])'
    );

    if (circleLinks.length === 0) return;

    const workId = getWorkIdFromLocation();

    circleLinks.forEach((circleLink) => {
      if (circleLink.dataset.dlsiteHelperRenamed !== "true") {
        replaceAnchorLabelText(circleLink, "DLSiteでサークルページを開く");
        circleLink.dataset.dlsiteHelperRenamed = "true";
      }

      if (!workId) return;

      const existingWorkLink = circleLink.parentElement?.querySelector(
        'a[data-dlsite-helper-work-link="true"]'
      );

      let floor = "maniax";
      try {
        const url = new URL(circleLink.href);
        const seg = url.pathname.split("/").filter(Boolean)[0];
        if (seg) floor = seg;
      } catch {
      }

      const workPageUrl = `https://www.dlsite.com/${floor}/work/=/product_id/${workId}.html`;

      if (existingWorkLink) {
        if (existingWorkLink.href !== workPageUrl) {
          existingWorkLink.href = workPageUrl;
        }
        return;
      }

      const workLink = circleLink.cloneNode(true);
      delete workLink.dataset.dlsiteHelperRenamed;
      workLink.dataset.dlsiteHelperWorkLink = "true";
      workLink.href = workPageUrl;
      replaceAnchorLabelText(workLink, "DLSiteで作品ページを開く");

      circleLink.insertAdjacentElement("afterend", workLink);
    });
  }

  enhanceCircleAndWorkLinks();

  /**
   * ABリピート機能
   */
  const abState = {
    mode: "off",
    nativeStepsRemaining: 0,
    pointA: null,
    pointB: null,
    trackKey: "",
    isSeeking: false,
  };

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "00:00";
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function getSeekSliderContext() {
    const sliderRoot = document.querySelector('div[role="group"][aria-label="再生位置"]');
    if (!sliderRoot) return null;
    const rangeInput = sliderRoot.querySelector('input[type="range"]');
    const trackEl = sliderRoot.querySelector('div[class*="_track_"]');
    const controlEl = sliderRoot.querySelector('div[class*="_control_"]') || trackEl;
    if (!rangeInput || !trackEl || !controlEl) return null;

    const ariaNow = parseFloat(rangeInput.getAttribute("aria-valuenow") ?? "");
    const valNow = parseFloat(rangeInput.value ?? "0");
    const current = Number.isFinite(ariaNow) ? ariaNow : Number.isFinite(valNow) ? valNow : 0;
    const max = parseFloat(rangeInput.max || "0");
    return {
      sliderRoot,
      rangeInput,
      trackEl,
      controlEl,
      current,
      max: Number.isFinite(max) && max > 0 ? max : 0,
    };
  }

  function getActiveAudioElement() {
    const audios = Array.from(document.querySelectorAll("audio, video"));
    return (
      audios.find((el) => !el.paused && el.readyState > 0) ||
      audios.find((el) => el.readyState > 0 || el.currentSrc) ||
      null
    );
  }

  function getCurrentPlaybackTime() {
    const ctx = getSeekSliderContext();
    if (ctx && Number.isFinite(ctx.current)) {
      return ctx.current;
    }
    const elapsedEl = document.querySelector('div[class*="_elapsedTime_"]');
    if (elapsedEl && elapsedEl.textContent) {
      const parts = elapsedEl.textContent.trim().split(":").map(Number);
      if (parts.length === 2 && parts.every(Number.isFinite)) {
        return parts[0] * 60 + parts[1];
      }
      if (parts.length === 3 && parts.every(Number.isFinite)) {
        return parts[0] * 3600 + parts[1] * 60 + parts[2];
      }
    }
    const audio = getActiveAudioElement();
    if (audio && Number.isFinite(audio.currentTime)) {
      return audio.currentTime;
    }
    return 0;
  }

  function getDuration() {
    const ctx = getSeekSliderContext();
    if (ctx && ctx.max > 0) return ctx.max;
    const audio = getActiveAudioElement();
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      return audio.duration;
    }
    return 0;
  }

  function getCurrentTrackKey() {
    const titleEl = document.querySelector('div[class*="_titleInner_"]');
    const albumEl = document.querySelector('div[class*="_album_"]');
    return `${titleEl?.textContent || ""}::${albumEl?.textContent || ""}`;
  }

  function seekToTime(targetSec) {
    if (abState.isSeeking) return;
    abState.isSeeking = true;
    try {
      const clamped = Math.max(0, targetSec);

      window.dispatchEvent(
        new CustomEvent("dlsite-helper:seek", {
          detail: clamped,
        })
      );

      const audio = getActiveAudioElement();
      if (audio) {
        audio.currentTime = clamped;
      }
    } finally {
      setTimeout(() => {
        abState.isSeeking = false;
      }, 120);
    }
  }

  function resetAbRepeat() {
    abState.mode = "off";
    abState.nativeStepsRemaining = 0;
    abState.pointA = null;
    abState.pointB = null;
    renderAbRepeatUI();
  }

  function handleRepeatButtonClick(event) {
    if (!settings.enabled) return;

    if (abState.mode === "off" && !event.shiftKey) {
      if (abState.nativeStepsRemaining === 0) {
        abState.nativeStepsRemaining = 1;
        setTimeout(renderAbRepeatUI, 50);
        return;
      }
      if (abState.nativeStepsRemaining > 0) {
        abState.nativeStepsRemaining -= 1;
        if (abState.nativeStepsRemaining === 0) {
          abState.nativeStepsRemaining = -1;
        }
        setTimeout(renderAbRepeatUI, 50);
        return;
      }
    }

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    const now = getCurrentPlaybackTime();
    const duration = getDuration();
    abState.trackKey = getCurrentTrackKey();

    if (abState.mode === "off") {
      abState.nativeStepsRemaining = 0;
      abState.pointA = now;
      abState.pointB = null;
      abState.mode = "waitingB";
    } else if (abState.mode === "waitingB") {
      let b = now;
      if (Math.abs(b - abState.pointA) < 0.5) {
        b = duration > 0 ? Math.min(duration, abState.pointA + 5) : abState.pointA + 5;
      }
      if (b < abState.pointA) {
        abState.pointB = abState.pointA;
        abState.pointA = b;
      } else {
        abState.pointB = b;
      }
      abState.mode = "looping";
      seekToTime(abState.pointA);
    } else {
      const btn = event.currentTarget;
      resetAbRepeat();
      if (btn instanceof HTMLElement) {
        btn.removeEventListener("click", handleRepeatButtonClick, true);
        btn.click();
        btn.addEventListener("click", handleRepeatButtonClick, true);
      }
      return;
    }

    renderAbRepeatUI();
  }

  function attachMarkerDrag(markerEl, pointType) {
    let dragging = false;

    const onPointerMove = (e) => {
      if (!dragging) return;
      const ctx = getSeekSliderContext();
      if (!ctx || ctx.max <= 0) return;
      const rect = ctx.trackEl.getBoundingClientRect();
      if (rect.width <= 0) return;

      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const newSec = ratio * ctx.max;

      if (pointType === "A") {
        abState.pointA =
          abState.pointB !== null ? Math.min(newSec, Math.max(0, abState.pointB - 0.5)) : newSec;
      } else {
        abState.pointB =
          abState.pointA !== null
            ? Math.max(newSec, Math.min(ctx.max, abState.pointA + 0.5))
            : newSec;
      }
      renderAbRepeatUI();
    };

    const onPointerUp = (e) => {
      if (!dragging) return;
      dragging = false;
      markerEl.dataset.dragging = "false";
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      e.stopPropagation();
    };

    markerEl.addEventListener(
      "pointerdown",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        dragging = true;
        markerEl.dataset.dragging = "true";
        window.addEventListener("pointermove", onPointerMove, true);
        window.addEventListener("pointerup", onPointerUp, true);
      },
      true
    );
  }

  function renderAbRepeatUI() {
    const repeatButtons = document.querySelectorAll(
      'button[class*="_repeat_"], button[data-dd-action-name="player.repeat"]'
    );
    repeatButtons.forEach((btn) => {
      let badge = btn.querySelector(".dlsite-ab-badge");
      if (abState.mode === "off") {
        if (badge) badge.remove();
        const offLabel =
          abState.nativeStepsRemaining === -1
            ? "次クリックでA地点を設定 / Shift+クリックで即ABリピート"
            : "通常リピート切替 (1曲リピートの次にABリピート / Shift+クリックで即ABリピート)";
        if (btn.title !== offLabel) {
          btn.title = offLabel;
        }
        return;
      }

      if (!badge) {
        badge = document.createElement("span");
        badge.className = "dlsite-ab-badge";
        btn.appendChild(badge);
      }

      if (abState.mode === "waitingB") {
        if (badge.textContent !== "A") badge.textContent = "A";
        if (badge.dataset.state !== "waiting") badge.dataset.state = "waiting";
        const label = `ABリピート: A=${formatTime(abState.pointA)} (クリックでB地点を設定)`;
        if (btn.getAttribute("aria-label") !== label) {
          btn.setAttribute("aria-label", label);
          btn.title = label;
        }
      } else if (abState.mode === "looping") {
        if (badge.textContent !== "AB") badge.textContent = "AB";
        if (badge.dataset.state !== "active") badge.dataset.state = "active";
        const label = `ABリピート中: ${formatTime(abState.pointA)} - ${formatTime(abState.pointB)} (クリックで解除)`;
        if (btn.getAttribute("aria-label") !== label) {
          btn.setAttribute("aria-label", label);
          btn.title = label;
        }
      }
    });

    const ctx = getSeekSliderContext();
    if (!ctx) return;

    const { trackEl, controlEl, max } = ctx;
    let rangeEl = trackEl.querySelector(".dlsite-ab-range");
    let markerA = controlEl.querySelector('.dlsite-ab-marker[data-point="A"]');
    let markerB = controlEl.querySelector('.dlsite-ab-marker[data-point="B"]');

    if (abState.mode === "off" || max <= 0) {
      rangeEl?.remove();
      markerA?.remove();
      markerB?.remove();
      return;
    }

    if (abState.pointA !== null) {
      if (!markerA) {
        markerA = document.createElement("div");
        markerA.className = "dlsite-ab-marker";
        markerA.dataset.point = "A";
        markerA.textContent = "A";
        attachMarkerDrag(markerA, "A");
        controlEl.appendChild(markerA);
      }
      const pctA = Math.min(100, Math.max(0, (abState.pointA / max) * 100));
      markerA.style.insetInlineStart = `${pctA}%`;
      markerA.dataset.timeLabel = `A: ${formatTime(abState.pointA)}`;
      markerA.title = `A地点: ${formatTime(abState.pointA)} (ドラッグで調整)`;
    } else {
      markerA?.remove();
    }

    if (abState.pointB !== null) {
      if (!markerB) {
        markerB = document.createElement("div");
        markerB.className = "dlsite-ab-marker";
        markerB.dataset.point = "B";
        markerB.textContent = "B";
        attachMarkerDrag(markerB, "B");
        controlEl.appendChild(markerB);
      }
      const pctB = Math.min(100, Math.max(0, (abState.pointB / max) * 100));
      markerB.style.insetInlineStart = `${pctB}%`;
      markerB.dataset.timeLabel = `B: ${formatTime(abState.pointB)}`;
      markerB.title = `B地点: ${formatTime(abState.pointB)} (ドラッグで調整)`;

      if (!rangeEl) {
        rangeEl = document.createElement("div");
        rangeEl.className = "dlsite-ab-range";
        trackEl.appendChild(rangeEl);
      }
      const pctA = Math.min(100, Math.max(0, ((abState.pointA ?? 0) / max) * 100));
      rangeEl.style.insetInlineStart = `${pctA}%`;
      rangeEl.style.width = `${Math.max(0, pctB - pctA)}%`;
    } else {
      markerB?.remove();
      rangeEl?.remove();
    }
  }

  function checkAbRepeatLoop() {
    if (!settings.enabled || abState.mode === "off") return;

    const currentTrack = getCurrentTrackKey();
    if (abState.trackKey && currentTrack && abState.trackKey !== currentTrack) {
      resetAbRepeat();
      return;
    }

    if (abState.mode !== "looping" || abState.pointA === null || abState.pointB === null) {
      return;
    }

    const now = getCurrentPlaybackTime();
    if (now >= abState.pointB || now < abState.pointA - 0.5) {
      seekToTime(abState.pointA);
    }
  }

  function handlePlayPauseButtonClick() {
    if (!settings.enabled) return;
    if (abState.mode !== "looping" || abState.pointA === null) return;

    const audio = getActiveAudioElement();
    const isCurrentlyPaused = audio
      ? audio.paused
      : Boolean(document.querySelector('button[data-control="play-pause"] svg path[d*="80 50"]'));

    if (isCurrentlyPaused) {
      setTimeout(() => {
        if (abState.mode === "looping" && abState.pointA !== null) {
          seekToTime(abState.pointA);
        }
      }, 30);
    }
  }

  function setupAbRepeatUI() {
    if (!settings.enabled) return;

    const repeatButtons = document.querySelectorAll(
      'button[class*="_repeat_"], button[data-dd-action-name="player.repeat"]'
    );
    let newlyBound = false;
    repeatButtons.forEach((btn) => {
      if (btn.dataset.dlsiteHelperAbBound === "true") return;
      btn.dataset.dlsiteHelperAbBound = "true";
      btn.addEventListener("click", handleRepeatButtonClick, true);
      newlyBound = true;
    });

    const playPauseButtons = document.querySelectorAll('button[data-control="play-pause"]');
    playPauseButtons.forEach((btn) => {
      if (btn.dataset.dlsiteHelperPlayBound === "true") return;
      btn.dataset.dlsiteHelperPlayBound = "true";
      btn.addEventListener("click", handlePlayPauseButtonClick, true);
    });

    if (newlyBound || abState.mode !== "off") {
      renderAbRepeatUI();
    }
  }

  setInterval(checkAbRepeatLoop, 200);

  setupAbRepeatUI();

  function isWorkDetailPage() {
    return (
      location.hostname === "www.dlsite.com" &&
      /\/work\/=\/product_id\/[A-Z]{2}\d+\.html/i.test(location.pathname)
    );
  }

  function removeScrollToTopButton() {
    const existing = document.getElementById("dlsite-helper-scroll-top");
    if (existing) existing.remove();
  }

  function setupScrollToTopButton() {
    if (!settings.enabled || !isWorkDetailPage()) {
      removeScrollToTopButton();
      return;
    }
    if (!document.body || document.getElementById("dlsite-helper-scroll-top")) return;

    const btn = document.createElement("button");
    btn.id = "dlsite-helper-scroll-top";
    btn.type = "button";
    btn.className = "dlsite-scroll-top-btn";
    btn.title = "ページ上部へ戻る";
    btn.setAttribute("aria-label", "ページ上部へ戻る");
    btn.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5a1 1 0 0 1 .71.29l7 7a1 1 0 1 1-1.42 1.42L12 7.91l-6.29 6.3a1 1 0 0 1-1.42-1.42l7-7A1 1 0 0 1 12 5.5z"/></svg>';

    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.body.appendChild(btn);
  }

  setupScrollToTopButton();

  /**
   * スリープタイマー機能
   */
  function pausePlaybackForSleepTimer() {
    window.dispatchEvent(new CustomEvent("dlsite-helper:pause"));

    const audio = getActiveAudioElement();
    if (audio && !audio.paused) {
      audio.pause();
    }

    const playPauseBtn = document.querySelector('button[data-control="play-pause"]');
    if (playPauseBtn) {
      const isShowingPlayTriangle = Boolean(
        playPauseBtn.querySelector('svg path[d*="80 50"]')
      );
      if (!isShowingPlayTriangle) {
        playPauseBtn.click();
      }
    }
  }

  function formatSleepRemaining(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  async function setSleepTimerMinutes(minutes) {
    if (!minutes || minutes <= 0) {
      settings.sleepTimerEndTime = null;
      await api.storage.local.set({ sleepTimerEndTime: null });
    } else {
      const mins = Math.max(1, Math.min(720, Number(minutes)));
      const endTime = Date.now() + mins * 60 * 1000;
      settings.sleepTimerEndTime = endTime;
      await api.storage.local.set({ sleepTimerEndTime: endTime });
    }
    updateSleepTimerBadge();
  }

  function updateSleepTimerBadge() {
    const btn = document.getElementById("dlsite-helper-sleep-btn");
    const dotEl = document.getElementById("dlsite-helper-sleep-dot");
    const menuTitleEl = document.getElementById("dlsite-helper-sleep-title");
    if (!btn) return;

    const endTime = Number(settings.sleepTimerEndTime) || 0;
    const now = Date.now();
    if (endTime > now) {
      const remainText = formatSleepRemaining(endTime - now);
      btn.dataset.active = "true";
      btn.title = `スリープタイマー作動中 (残り ${remainText})`;
      if (dotEl) dotEl.hidden = false;
      if (menuTitleEl) menuTitleEl.textContent = `スリープタイマー (残り ${remainText})`;
    } else {
      btn.dataset.active = "false";
      btn.title = "スリープタイマーを設定";
      if (dotEl) dotEl.hidden = true;
      if (menuTitleEl) menuTitleEl.textContent = "スリープタイマー";
    }
  }

  function checkSleepTimer() {
    if (!settings.enabled) return;
    const endTime = Number(settings.sleepTimerEndTime) || 0;
    if (!endTime) return;

    const now = Date.now();
    if (now >= endTime) {
      settings.sleepTimerEndTime = null;
      api.storage.local.set({ sleepTimerEndTime: null });
      pausePlaybackForSleepTimer();
    }
    updateSleepTimerBadge();
  }

  function removeSleepTimerUI() {
    const existing = document.getElementById("dlsite-helper-sleep-wrap");
    if (existing) existing.remove();
  }

  function setupSleepTimerUI() {
    if (!settings.enabled || location.hostname !== "play.dlsite.com") {
      removeSleepTimerUI();
      return;
    }

    const volumeWrapper = document.querySelector('div[class*="_volumeWrapper_"]');
    if (!volumeWrapper || !volumeWrapper.parentElement) return;
    if (document.getElementById("dlsite-helper-sleep-wrap")) {
      updateSleepTimerBadge();
      return;
    }

    const rowEl = volumeWrapper.parentElement;
    if (getComputedStyle(rowEl).position === "static") {
      rowEl.style.position = "relative";
    }

    const wrap = document.createElement("div");
    wrap.id = "dlsite-helper-sleep-wrap";
    wrap.className = "dlsite-sleep-timer-wrap";

    const btn = document.createElement("button");
    btn.id = "dlsite-helper-sleep-btn";
    btn.type = "button";
    btn.className = "dlsite-sleep-timer-btn";
    btn.title = "スリープタイマーを設定";
    btn.setAttribute("aria-label", "スリープタイマーを設定");
    btn.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10.01 10.01 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8.01 8.01 0 0 1-8 8zm.75-13h-1.5v5.25l4.5 2.67.75-1.23-3.75-2.19V7z"/></svg>' +
      '<span id="dlsite-helper-sleep-dot" class="dlsite-sleep-timer-dot" hidden></span>';

    const menu = document.createElement("div");
    menu.id = "dlsite-helper-sleep-menu";
    menu.className = "dlsite-sleep-timer-menu";
    menu.hidden = true;
    menu.innerHTML = `
      <div id="dlsite-helper-sleep-title" class="dlsite-sleep-timer-menu-title">スリープタイマー</div>
      <div class="dlsite-sleep-timer-presets">
        <button type="button" class="dlsite-sleep-timer-preset-btn" data-minutes="15">15分</button>
        <button type="button" class="dlsite-sleep-timer-preset-btn" data-minutes="30">30分</button>
        <button type="button" class="dlsite-sleep-timer-preset-btn" data-minutes="45">45分</button>
        <button type="button" class="dlsite-sleep-timer-preset-btn" data-minutes="60">60分</button>
        <button type="button" class="dlsite-sleep-timer-preset-btn" data-minutes="90">90分</button>
        <button type="button" class="dlsite-sleep-timer-preset-btn" data-minutes="120">120分</button>
      </div>
      <div class="dlsite-sleep-timer-custom-row">
        <input type="number" class="dlsite-sleep-timer-custom-input" min="1" max="720" value="30" placeholder="分" />
        <span>分</span>
        <button type="button" class="dlsite-sleep-timer-custom-btn">開始</button>
      </div>
      <button type="button" class="dlsite-sleep-timer-cancel-btn">タイマーを解除</button>
    `;

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
    });

    menu.addEventListener("click", (e) => {
      e.stopPropagation();
    });

    menu.querySelectorAll(".dlsite-sleep-timer-preset-btn").forEach((presetBtn) => {
      presetBtn.addEventListener("click", () => {
        setSleepTimerMinutes(Number(presetBtn.dataset.minutes));
        menu.hidden = true;
      });
    });

    const customInput = menu.querySelector(".dlsite-sleep-timer-custom-input");
    const customBtn = menu.querySelector(".dlsite-sleep-timer-custom-btn");
    customBtn.addEventListener("click", () => {
      setSleepTimerMinutes(Number(customInput.value));
      menu.hidden = true;
    });

    const cancelBtn = menu.querySelector(".dlsite-sleep-timer-cancel-btn");
    cancelBtn.addEventListener("click", () => {
      setSleepTimerMinutes(0);
      menu.hidden = true;
    });

    document.addEventListener("click", () => {
      if (!menu.hidden) menu.hidden = true;
    });

    wrap.appendChild(btn);
    wrap.appendChild(menu);
    volumeWrapper.parentElement.appendChild(wrap);
    updateSleepTimerBadge();
  }

  setInterval(checkSleepTimer, 1000);
  setupSleepTimerUI();

  /**
   * 「このサークルの作品一覧」欄の表示・非表示を切り替える
   */
  function applyCircleWorksListVisibility() {
    const shouldHide = Boolean(settings.enabled && settings.hideCircleWorksList);

    if (!shouldHide) {
      document
        .querySelectorAll('[data-dlsite-helper-hidden-circle-works="true"]')
        .forEach((el) => {
          delete el.dataset.dlsiteHelperHiddenCircleWorks;
        });
      return;
    }

    if (location.hostname !== "play.dlsite.com") return;

    const headings = document.querySelectorAll("h2");
    headings.forEach((h2) => {
      if (h2.textContent?.trim() !== "このサークルの作品一覧") return;
      const titleDiv = h2.closest('div[class*="_title_"]') || h2.parentElement;
      if (!titleDiv) return;

      const listEl = titleDiv.nextElementSibling;
      const parent = titleDiv.parentElement;
      if (
        parent &&
        parent.children.length === 2 &&
        parent.children[0] === titleDiv &&
        parent.children[1] === listEl
      ) {
        parent.dataset.dlsiteHelperHiddenCircleWorks = "true";
      } else {
        titleDiv.dataset.dlsiteHelperHiddenCircleWorks = "true";
        if (listEl && listEl.tagName.toUpperCase() === "UL") {
          listEl.dataset.dlsiteHelperHiddenCircleWorks = "true";
        }
      }
    });
  }

  applyCircleWorksListVisibility();

  /**
   * タブに作品名を表示しないように隠す
   */
  const MASKED_PLAY_TITLE = "DLSite Play";
  let lastOriginalPlayTitle = "";
  let titleObserver = null;

  function applyPlayPageTitleMask() {
    if (location.hostname !== "play.dlsite.com") return;

    const shouldMask = Boolean(settings.enabled && settings.maskPlayPageTitle);

    if (shouldMask) {
      if (document.title && document.title !== MASKED_PLAY_TITLE) {
        lastOriginalPlayTitle = document.title;
      }
      if (document.title !== MASKED_PLAY_TITLE) {
        document.title = MASKED_PLAY_TITLE;
      }

      if (!titleObserver) {
        const titleEl = document.querySelector("head > title") || document.head;
        if (titleEl) {
          titleObserver = new MutationObserver(() => {
            if (!settings.enabled || !settings.maskPlayPageTitle) return;
            if (document.title && document.title !== MASKED_PLAY_TITLE) {
              lastOriginalPlayTitle = document.title;
              document.title = MASKED_PLAY_TITLE;
            }
          });
          titleObserver.observe(titleEl, {
            childList: true,
            characterData: true,
            subtree: true,
          });
        }
      }
    } else {
      if (titleObserver) {
        titleObserver.disconnect();
        titleObserver = null;
      }
      if (document.title === MASKED_PLAY_TITLE && lastOriginalPlayTitle) {
        document.title = lastOriginalPlayTitle;
      }
    }
  }

  applyPlayPageTitleMask();

  let mutationTimer = null;
  const observer = new MutationObserver(() => {
    if (!settings.enabled || mutationTimer !== null) return;
    mutationTimer = setTimeout(() => {
      mutationTimer = null;
      if (!settings.enabled) return;
      enhanceCircleAndWorkLinks();
      setupAbRepeatUI();
      setupScrollToTopButton();
      setupSleepTimerUI();
      applyCircleWorksListVisibility();
      applyPlayPageTitleMask();
    }, 150);
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  } else {
    window.addEventListener("DOMContentLoaded", () => {
      enhanceCircleAndWorkLinks();
      setupScrollToTopButton();
      applyCircleWorksListVisibility();
      applyPlayPageTitleMask();
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  console.log("[DLsite Audio Helper] スクリプトを読み込みました。:", location.href);
})();
