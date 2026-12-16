// Right-click selected text on any page -> save it to memory.
importScripts("storage.js");

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "mb-save",
    title: "Save selection to Memory Bridge",
    contexts: ["selection"],
  });
});

// Content scripts can't open chrome-extension:// pages themselves, so they ask us to.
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
