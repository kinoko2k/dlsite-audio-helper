(async function () {
  const api = globalThis.extApi;
  const enabledInput = document.getElementById("enabled");
  const skipSecondsInput = document.getElementById("skipSeconds");
  const openOptionsButton = document.getElementById("openOptions");
  const statusText = document.getElementById("status");

  const showStatus = (msg) => {
    statusText.textContent = msg;
    setTimeout(() => {
      statusText.textContent = "";
    }, 1500);
  };

  const settings = await api.storage.local.get({
    enabled: true,
    skipSeconds: 10,
  });

  enabledInput.checked = Boolean(settings.enabled);
  skipSecondsInput.value = Number(settings.skipSeconds) || 10;

  enabledInput.addEventListener("change", async () => {
    await api.storage.local.set({ enabled: enabledInput.checked });
    showStatus("保存しました");
  });

  skipSecondsInput.addEventListener("change", async () => {
    const val = Math.max(1, Number(skipSecondsInput.value) || 10);
    skipSecondsInput.value = val;
    await api.storage.local.set({ skipSeconds: val });
    showStatus("保存しました");
  });

  openOptionsButton.addEventListener("click", () => {
    api.runtime.openOptionsPage();
  });
})();
