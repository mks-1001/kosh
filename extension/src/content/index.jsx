import React from 'react';
import { createRoot } from 'react-dom/client';
import ContentApp from './ContentApp';

// Inject styles directly to avoid relying on Vite's head injection for Shadow DOM
import styles from './ContentApp.css?inline';
import { initInstagramAdapter } from './adapters/instagram';
import { initTwitterAdapter } from './adapters/twitter';
import { initMediumAdapter } from './adapters/medium';
import { initYoutubeAdapter } from './adapters/youtube';
import { initLinkedinAdapter } from './adapters/linkedin';
import { initArxivAdapter } from './adapters/arxiv';

console.log("Kosh Content Script Loaded.");

const init = () => {
  const host = document.createElement('div');
  host.id = 'kosh-extension-root';
  document.body.appendChild(host);

  const shadowRoot = host.attachShadow({ mode: 'open' });
  
  const style = document.createElement('style');
  style.textContent = styles;
  shadowRoot.appendChild(style);

  const rootElement = document.createElement('div');
  shadowRoot.appendChild(rootElement);

  const root = createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <ContentApp />
    </React.StrictMode>
  );
};

// Ensure body exists before injecting
if (document.body) {
  init();
} else {
  document.addEventListener('DOMContentLoaded', init);
}

import { saveLink, deleteLink, getLinks, exportJSON } from '../lib/storage';
import { mergeData } from '../lib/utils';
// import { parseDomain } from ...

// Extension to WebApp Bridge
window.addEventListener('KOSH_WEBAPP_REQUEST_DATA', async () => {
  if (chrome && chrome.storage) {
    chrome.storage.local.get(['links', 'customPlatforms', 'theme'], (res) => {
      window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_RECEIVE_DATA', { detail: {
        links: res.links || [],
        customPlatforms: res.customPlatforms || [],
        theme: res.theme || 'dark'
      }}));
    });
  }
});

window.addEventListener('KOSH_WEBAPP_DELETE_LINK', async (e) => {
  await deleteLink(e.detail);
});

window.addEventListener('KOSH_WEBAPP_UPDATE_LINK', async (e) => {
  await saveLink(e.detail);
});

window.addEventListener('KOSH_WEBAPP_SET_THEME', (e) => {
  chrome.storage.local.set({ theme: e.detail });
});

window.addEventListener('KOSH_WEBAPP_CLEAR_DATA', () => {
  chrome.storage.local.set({ links: [] });
});

window.addEventListener('KOSH_WEBAPP_EXPORT_DATA', async () => {
  await exportJSON();
});

window.addEventListener('KOSH_WEBAPP_IMPORT_DATA', (e) => {
  chrome.storage.local.get('links', (res) => {
    const merged = mergeData(res.links || [], e.detail);
    chrome.storage.local.set({ links: merged });
  });
});

window.addEventListener('KOSH_WEBAPP_ADD_PLATFORM', (e) => {
  chrome.storage.local.get('customPlatforms', (res) => {
    const cp = res.customPlatforms || [];
    cp.push(e.detail);
    chrome.storage.local.set({ customPlatforms: cp });
  });
});

window.addEventListener('KOSH_WEBAPP_REMOVE_PLATFORM', (e) => {
  chrome.storage.local.get('customPlatforms', (res) => {
    const cp = res.customPlatforms || [];
    cp.splice(e.detail, 1);
    chrome.storage.local.set({ customPlatforms: cp });
  });
});

window.addEventListener('KOSH_WEBAPP_GET_SYNC_STATUS', () => {
  chrome.runtime.sendMessage({ action: 'GET_SYNC_STATUS' }, (response) => {
    window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_SYNC_STATUS', { detail: response }));
  });
});

window.addEventListener('KOSH_WEBAPP_CONNECT_DRIVE', () => {
  chrome.runtime.sendMessage({ action: 'CONNECT_DRIVE' }, (response) => {
    window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_SYNC_STATUS', { detail: response }));
  });
});

window.addEventListener('KOSH_WEBAPP_SYNC_PUSH', () => {
  window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_SYNC_STATUS', { detail: { status: 'Connected', isSyncing: true } }));
  chrome.runtime.sendMessage({ action: 'SYNC_PUSH' }, (response) => {
    window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_SYNC_STATUS', { detail: response }));
  });
});

window.addEventListener('KOSH_WEBAPP_SYNC_PULL', () => {
  window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_SYNC_STATUS', { detail: { status: 'Connected', isSyncing: true } }));
  chrome.runtime.sendMessage({ action: 'SYNC_PULL' }, (response) => {
    window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_SYNC_STATUS', { detail: response }));
  });
});

// Run Platform Adapters
const hostname = window.location.hostname;
if (hostname.includes('instagram.com')) {
  initInstagramAdapter();
} else if (hostname.includes('twitter.com') || hostname.includes('x.com')) {
  initTwitterAdapter();
} else if (hostname.includes('medium.com')) {
  initMediumAdapter();
} else if (hostname.includes('youtube.com')) {
  initYoutubeAdapter();
} else if (hostname.includes('linkedin.com')) {
  initLinkedinAdapter();
} else if (hostname.includes('arxiv.org')) {
  initArxivAdapter();
}
