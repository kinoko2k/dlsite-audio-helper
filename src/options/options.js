(async function () {
  const api = globalThis.extApi;
  const enabledInput = document.getElementById("enabled");
  const hideCircleWorksListInput = document.getElementById("hideCircleWorksList");
  const maskPlayPageTitleInput = document.getElementById("maskPlayPageTitle");
  const saveButton = document.getElementById("saveButton");
  const statusText = document.getElementById("status");

  const settings = await api.storage.local.get({
    enabled: true,
    hideCircleWorksList: false,
    maskPlayPageTitle: false,
  });

  enabledInput.checked = Boolean(settings.enabled);
  hideCircleWorksListInput.checked = Boolean(settings.hideCircleWorksList);
  maskPlayPageTitleInput.checked = Boolean(settings.maskPlayPageTitle);

  saveButton.addEventListener("click", async () => {
    await api.storage.local.set({
      enabled: enabledInput.checked,
      hideCircleWorksList: hideCircleWorksListInput.checked,
      maskPlayPageTitle: maskPlayPageTitleInput.checked,
    });

    statusText.textContent = "設定を保存しました。";
    setTimeout(() => {
      statusText.textContent = "";
    }, 2000);
  });
})();
