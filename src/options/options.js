(async function () {
  const api = globalThis.extApi;
  const enabledInput = document.getElementById("enabled");
  const saveButton = document.getElementById("saveButton");
  const statusText = document.getElementById("status");

  const settings = await api.storage.local.get({
    enabled: true,
  });

  enabledInput.checked = Boolean(settings.enabled);

  saveButton.addEventListener("click", async () => {
    await api.storage.local.set({
      enabled: enabledInput.checked,
    });

    statusText.textContent = "設定を保存しました。";
    setTimeout(() => {
      statusText.textContent = "";
    }, 2000);
  });
})();
