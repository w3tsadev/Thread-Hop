chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "mb-save",
    title: "Save selection to Thread Hop",
    contexts: ["selection"],
  });
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (sender.id === chrome.runtime.id && msg && msg.type === "open-manager") {
    chrome.tabs.create({ url: chrome.runtime.getURL("popup.html") });
  }
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId === "mb-save" && info.selectionText) {
    await MB.add(info.selectionText, { source: "selection" });
  }
});
