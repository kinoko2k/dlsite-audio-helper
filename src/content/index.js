(async function () {
  const api = globalThis.extApi || (typeof browser !== "undefined" ? browser : chrome);

  const DEFAULT_SETTINGS = {
    enabled: true,
  };

  let settings = await api.storage.local.get(DEFAULT_SETTINGS);

  api.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    for (const [key, { newValue }] of Object.entries(changes)) {
      settings[key] = newValue;
    }
    console.log("[DLsite Audio Helper] Settings updated:", settings);
    if (settings.enabled) {
      enhanceCircleAndWorkLinks();
    }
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
   * 矢印キーを反応させる
   */
  window.addEventListener(
    "keydown",
    (event) => {
      if (!settings.enabled) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      if (isEditableElement(event.target)) return;

      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

      const direction = event.key === "ArrowLeft" ? "backward" : "forward";

      if (clickSeekButton(direction)) {
        event.preventDefault();
        event.stopPropagation();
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
    if (!settings.enabled) return;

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

  const observer = new MutationObserver(() => {
    if (!settings.enabled) return;
    enhanceCircleAndWorkLinks();
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  } else {
    window.addEventListener("DOMContentLoaded", () => {
      enhanceCircleAndWorkLinks();
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  console.log("[DLsite Audio Helper] スクリプトを読み込みました。:", location.href);
})();
