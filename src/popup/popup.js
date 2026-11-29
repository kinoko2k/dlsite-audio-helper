(async function () {
  const api = globalThis.extApi;
  const enabledInput = document.getElementById("enabled");
  const hideCircleWorksListInput = document.getElementById("hideCircleWorksList");
  const maskPlayPageTitleInput = document.getElementById("maskPlayPageTitle");
  const openOptionsButton = document.getElementById("openOptions");
  const statusText = document.getElementById("status");
  const sleepRemainingEl = document.getElementById("sleepRemaining");
  const sleepCustomInput = document.getElementById("sleepCustomMinutes");
  const sleepStartCustomBtn = document.getElementById("sleepStartCustom");
  const sleepCancelBtn = document.getElementById("sleepCancel");
  const presetBtns = document.querySelectorAll(".sleep-preset-btn");

  const showStatus = (msg) => {
    statusText.textContent = msg;
    setTimeout(() => {
      statusText.textContent = "";
    }, 1500);
  };

  const settings = await api.storage.local.get({
    enabled: true,
    hideCircleWorksList: false,
    maskPlayPageTitle: false,
    sleepTimerEndTime: null,
  });

  enabledInput.checked = Boolean(settings.enabled);
  hideCircleWorksListInput.checked = Boolean(settings.hideCircleWorksList);
  maskPlayPageTitleInput.checked = Boolean(settings.maskPlayPageTitle);
  let sleepTimerEndTime = settings.sleepTimerEndTime || null;

  function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updateSleepDisplay() {
    if (!sleepTimerEndTime || sleepTimerEndTime <= Date.now()) {
      sleepRemainingEl.textContent = "OFF";
      sleepRemainingEl.dataset.active = "false";
      return;
    }
    const remainMs = sleepTimerEndTime - Date.now();
    sleepRemainingEl.textContent = `残り ${formatCountdown(remainMs)}`;
    sleepRemainingEl.dataset.active = "true";
  }

  async function startSleepTimer(minutes) {
    const mins = Math.max(1, Math.min(720, Number(minutes) || 30));
    sleepTimerEndTime = Date.now() + mins * 60 * 1000;
    await api.storage.local.set({ sleepTimerEndTime });
    updateSleepDisplay();
    showStatus(`${mins}分のタイマーを開始しました`);
  }

  async function cancelSleepTimer() {
    sleepTimerEndTime = null;
    await api.storage.local.set({ sleepTimerEndTime: null });
    updateSleepDisplay();
    showStatus("タイマーを解除しました");
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      startSleepTimer(Number(btn.dataset.minutes));
    });
  });

  sleepStartCustomBtn.addEventListener("click", () => {
    startSleepTimer(Number(sleepCustomInput.value));
  });

  sleepCancelBtn.addEventListener("click", () => {
    cancelSleepTimer();
  });

  api.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.sleepTimerEndTime) {
      sleepTimerEndTime = changes.sleepTimerEndTime.newValue || null;
      updateSleepDisplay();
    }
  });

  updateSleepDisplay();
  setInterval(updateSleepDisplay, 1000);

  enabledInput.addEventListener("change", async () => {
    await api.storage.local.set({ enabled: enabledInput.checked });
    showStatus("保存しました");
  });

  hideCircleWorksListInput.addEventListener("change", async () => {
    await api.storage.local.set({ hideCircleWorksList: hideCircleWorksListInput.checked });
    showStatus("保存しました");
  });

  maskPlayPageTitleInput.addEventListener("change", async () => {
    await api.storage.local.set({ maskPlayPageTitle: maskPlayPageTitleInput.checked });
    showStatus("保存しました");
  });

  openOptionsButton.addEventListener("click", () => {
    api.runtime.openOptionsPage();
  });
})();
