// src/background/index.js
import { saveLink } from '../lib/storage';
import { DEFAULT_PLATFORMS } from '../lib/utils';

console.log("Kosh Background Service Worker Initialized.");

chrome.runtime.onInstalled.addListener(() => {
  console.log("Kosh Extension Installed.");
  chrome.contextMenus.create({
    id: "save-to-kosh",
    title: "Save to Kosh",
    contexts: ["page", "selection", "link"]
  });
  
  chrome.storage.local.get(['hasSeenLanding', 'customPlatforms'], (result) => {
    if (!result.hasSeenLanding) {
      chrome.tabs.create({ url: chrome.runtime.getURL('src/pages/dashboard/index.html') });
      chrome.storage.local.set({ hasSeenLanding: true });
    }
    if (!result.customPlatforms || result.customPlatforms.length === 0) {
      chrome.storage.local.set({ customPlatforms: DEFAULT_PLATFORMS });
    }
  });
});

// Listen to storage changes to update the badge count
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.links) {
    const links = changes.links.newValue || [];
    const count = links.length;
    if (count > 0) {
      chrome.action.setBadgeText({ text: count.toString() });
      chrome.action.setBadgeBackgroundColor({ color: '#8b5cf6' }); 
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  }
});

async function triggerDialog(tab, url, title, snippet) {
  try {
    // Attempt to send message to the React content script
    await chrome.tabs.sendMessage(tab.id, {
      action: 'OPEN_DIALOG',
      data: { url, title, snippet }
    });
  } catch (err) {
    // If the content script isn't loaded (e.g. chrome:// URL or extension page), fallback to silent save
    console.log("Content script not reachable, falling back to silent save.", err);
    await saveLink({
      url,
      title,
      snippets: snippet ? [{ text: snippet, added_at: new Date().toISOString() }] : [],
      note: "Saved via background fallback (no dialog)",
      tags: []
    });
    // In fallback mode, we can't show a toast on the page, so we just rely on the badge update.
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "save-to-kosh") {
    const url = info.linkUrl || info.pageUrl || tab.url;
    const title = tab.title || url;
    const snippet = info.selectionText || "";
    
    await triggerDialog(tab, url, title, snippet);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "quick-save") {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      let snippet = "";
      try {
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => window.getSelection().toString()
        });
        snippet = results[0]?.result || "";
      } catch (e) {
        console.warn("Could not extract snippet", e);
      }

      await triggerDialog(tab, tab.url, tab.title, snippet);
    }
  }
});

// Initial badge update
chrome.storage.local.get('links', (result) => {
  const links = result.links || [];
  const count = links.length;
  if (count > 0) {
    chrome.action.setBadgeText({ text: count.toString() });
    chrome.action.setBadgeBackgroundColor({ color: '#8b5cf6' }); 
  }
});
