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
    console.log("[DLsite Audio Helper] 設定を読み込みました。", settings);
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

  console.log("[DLsite Audio Helper] スクリプトを読み込みました。:", location.href);
})();
