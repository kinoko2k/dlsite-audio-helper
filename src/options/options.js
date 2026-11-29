(async function () {
  const api = globalThis.extApi;
  const enabledInput = document.getElementById("enabled");
  const hideCircleWorksListInput = document.getElementById("hideCircleWorksList");
  const saveButton = document.getElementById("saveButton");
  const statusText = document.getElementById("status");

  const settings = await api.storage.local.get({
    enabled: true,
    hideCircleWorksList: false,
  });

  enabledInput.checked = Boolean(settings.enabled);
  hideCircleWorksListInput.checked = Boolean(settings.hideCircleWorksList);

  saveButton.addEventListener("click", async () => {
    await api.storage.local.set({
      enabled: enabledInput.checked,
      hideCircleWorksList: hideCircleWorksListInput.checked,
    });

    statusText.textContent = "設定を保存しました。";
    setTimeout(() => {
      statusText.textContent = "";
    }, 2000);
  });
})();
