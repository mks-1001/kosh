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
}
