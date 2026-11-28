(async function () {
  const api = globalThis.extApi;
  const enabledInput = document.getElementById("enabled");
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
  });

  enabledInput.checked = Boolean(settings.enabled);

  enabledInput.addEventListener("change", async () => {
    await api.storage.local.set({ enabled: enabledInput.checked });
    showStatus("保存しました");
  });

  openOptionsButton.addEventListener("click", () => {
    api.runtime.openOptionsPage();
  });
})();
