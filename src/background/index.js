const api = typeof browser !== "undefined" ? browser : chrome;

const DEFAULT_SETTINGS = {
  enabled: true,
  hideCircleWorksList: false,
  maskPlayPageTitle: false,
};

api.runtime.onInstalled.addListener(async (details) => {
  console.log("[DLsite Audio Helper] インストール済み:", details.reason);

  const current = await api.storage.local.get(Object.keys(DEFAULT_SETTINGS));
  const toSave = { ...DEFAULT_SETTINGS, ...current };
  await api.storage.local.set(toSave);
});

api.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "GET_SETTINGS") {
    api.storage.local.get(DEFAULT_SETTINGS).then((settings) => {
      sendResponse({ ok: true, settings });
    });
    return true;
  }
  return false;
});
