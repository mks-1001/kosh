import React, { useState, useEffect } from 'react';
import './Popup.css';

export default function Popup() {
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    if (chrome && chrome.storage) {
      chrome.storage.local.get('theme', (res) => {
        const currentTheme = res.theme || 'dark';
        setTheme(currentTheme);
        document.body.setAttribute('data-theme', currentTheme);
      });
    }
  }, []);

  const openDashboard = () => {
    if (chrome && chrome.tabs) {
      chrome.tabs.create({ url: chrome.runtime.getURL('src/pages/dashboard/index.html') });
      window.close();
    }
  };

  const capturePage = async () => {
    if (chrome && chrome.tabs) {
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

        try {
          await chrome.tabs.sendMessage(tab.id, {
            action: 'OPEN_DIALOG',
            data: { url: tab.url, title: tab.title, snippet }
          });
        } catch (err) {
          console.log("Content script not reachable.", err);
        }
      }
      window.close();
    }
  };

  return (
    <div className="popup-container mini-menu">
      <header className="popup-header">
        <div className="logo">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22h14a2 2 0 0 0 2-2V7.5L14.5 2H6a2 2 0 0 0-2 2v4"/><polyline points="14 2 14 8 20 8"/><path d="M2 15h10"/><path d="m9 18 3-3-3-3"/></svg>
          <span>Kosh Menu</span>
        </div>
      </header>
      
      <div className="menu-actions">
        <button onClick={openDashboard} className="menu-btn dashboard-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="9"></rect><rect x="14" y="3" width="7" height="5"></rect><rect x="14" y="12" width="7" height="9"></rect><rect x="3" y="16" width="7" height="5"></rect></svg>
          Go to Dashboard
        </button>
        <button onClick={capturePage} className="menu-btn capture-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          Capture Page
        </button>
      </div>
    </div>
  );
}
