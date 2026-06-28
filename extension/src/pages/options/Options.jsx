import React, { useState, useEffect } from 'react';
import { exportJSON, getLinks } from '../../lib/storage';
import { pushToDrive, pullFromDrive } from '../../lib/sync';
import { mergeData } from '../../lib/utils';
import '../dashboard/Dashboard.css';
import './Options.css';

export default function Options() {
  const [syncStatus, setSyncStatus] = useState('Not connected');
  const [authError, setAuthError] = useState('');
  const [customPlatforms, setCustomPlatforms] = useState([]);
  const [newPlatformDomain, setNewPlatformDomain] = useState('');
  const [newPlatformLabel, setNewPlatformLabel] = useState('');
  const [newPlatformColor, setNewPlatformColor] = useState('#8b5cf6');
  const [theme, setTheme] = useState('dark');
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    if (chrome && chrome.identity) {
      chrome.identity.getAuthToken({ interactive: false }, function(token) {
        if (!chrome.runtime.lastError && token) {
          setSyncStatus('Connected');
        }
      });
    }
    if (chrome && chrome.storage) {
      chrome.storage.local.get(['customPlatforms', 'theme'], (res) => {
        setCustomPlatforms(res.customPlatforms || []);
        const currentTheme = res.theme || 'dark';
        setTheme(currentTheme);
        document.body.setAttribute('data-theme', currentTheme);
      });
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.body.setAttribute('data-theme', nextTheme);
    chrome.storage.local.set({ theme: nextTheme });
  };

  const handleConnectDrive = () => {
    setAuthError('');
    chrome.identity.getAuthToken({ interactive: true }, function(token) {
      if (chrome.runtime.lastError) {
        const errorMsg = chrome.runtime.lastError.message;
        setAuthError(errorMsg);
        if (errorMsg.includes('bad client id')) {
          setSyncStatus('Configuration Required');
        } else {
          setSyncStatus('Connection Failed');
        }
      } else {
        setSyncStatus("Connected");
      }
    });
  };

  const handleExport = async () => {
    await exportJSON();
  };

  const handleClear = async () => {
    if (confirm("Are you sure you want to delete all local saves? This cannot be undone.")) {
      await chrome.storage.local.set({ links: [] });
      alert("Local data cleared.");
    }
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const importedData = JSON.parse(event.target.result);
        if (!Array.isArray(importedData)) {
          alert("Invalid file format. Expected a JSON array.");
          return;
        }

        const currentData = await getLinks();
        // Merge the imported data with current local data
        const merged = mergeData(currentData, importedData);
        
        await chrome.storage.local.set({ links: merged });
        alert(`Successfully imported ${importedData.length} items!`);
      } catch (err) {
        console.error("Import error:", err);
        alert("Error parsing the JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input so the same file can be selected again
  };

  const handlePush = async () => {
    setIsSyncing(true);
    setAuthError('');
    try {
      await pushToDrive();
      alert('Successfully pushed to Google Drive!');
    } catch (err) {
      console.error(err);
      setAuthError(err.message || 'Error pushing to Drive');
    }
    setIsSyncing(false);
  };

  const handlePull = async () => {
    setIsSyncing(true);
    setAuthError('');
    try {
      await pullFromDrive();
      alert('Successfully pulled and merged data from Google Drive!');
    } catch (err) {
      console.error(err);
      setAuthError(err.message || 'Error pulling from Drive');
    }
    setIsSyncing(false);
  };

  const handleAddPlatform = async () => {
    if (!newPlatformDomain || !newPlatformLabel) return;
    
    const domainToSave = newPlatformDomain.trim();
    if (customPlatforms.some(p => p.domain.toLowerCase() === domainToSave.toLowerCase())) {
      alert("A platform with this domain already exists. If you wish to change its label or color, please remove it first.");
      return;
    }

    const updated = [...customPlatforms, { 
      domain: domainToSave, 
      label: newPlatformLabel.trim(),
      color: newPlatformColor
    }];
    setCustomPlatforms(updated);
    await chrome.storage.local.set({ customPlatforms: updated });
    setNewPlatformDomain('');
    setNewPlatformLabel('');
  };

  const handleRemovePlatform = async (index) => {
    const updated = customPlatforms.filter((_, i) => i !== index);
    setCustomPlatforms(updated);
    await chrome.storage.local.set({ customPlatforms: updated });
  };

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="logo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22h14a2 2 0 0 0 2-2V7.5L14.5 2H6a2 2 0 0 0-2 2v4"/><polyline points="14 2 14 8 20 8"/><path d="M2 15h10"/><path d="m9 18 3-3-3-3"/></svg>
          <span>Kosh</span>
        </div>
        <nav className="categories">
          <button className="nav-item" onClick={() => {
            if (chrome && chrome.tabs) {
              chrome.tabs.create({ url: chrome.runtime.getURL('src/pages/dashboard/index.html') });
            }
          }}>← Back to Dashboard</button>
        </nav>
        <div style={{ marginTop: 'auto', padding: '16px' }}>
          <button className="nav-item" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }} onClick={toggleTheme}>
            {theme === 'dark' ? (
              <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="4.22" x2="19.78" y2="5.64"/></svg> Light Mode</>
            ) : (
              <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg> Dark Mode</>
            )}
          </button>
        </div>
      </aside>
      
      <main className="content">
        <header className="content-header">
          <h1 className="category-title">Settings</h1>
        </header>
        
        <div className="settings-container" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '32px', alignItems: 'start' }}>
          
          {/* Left Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="settings-group" style={{ marginBottom: 0 }}>
              <h2>Google Drive Sync</h2>
              <div className="setting-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <div>
                    <div className="setting-title">Sync Status</div>
                    <div className="setting-desc" style={{ color: syncStatus === 'Connected' ? '#10b981' : (syncStatus.includes('Fail') || syncStatus.includes('Required') ? '#ef4444' : '#94a3b8') }}>
                      {syncStatus}
                    </div>
                  </div>
                  <button 
                    className="btn" 
                    onClick={handleConnectDrive} 
                    disabled={syncStatus === 'Connected'}
                  >
                    {syncStatus === 'Connected' ? 'Connected' : 'Connect Drive'}
                  </button>
                </div>
                {authError && (
                  <div style={{ marginTop: '12px', fontSize: '12px', color: '#fca5a5', background: 'rgba(239, 68, 68, 0.1)', padding: '8px', borderRadius: '4px', width: '100%', boxSizing: 'border-box' }}>
                    <strong>Error:</strong> {authError}
                    {authError.includes('bad client id') && (
                      <div style={{ marginTop: '4px', color: '#cbd5e1' }}>
                        To fix this, you must generate an OAuth2 Client ID from the Google Cloud Console and paste it into the <code>manifest.json</code> under the <code>oauth2.client_id</code> field.
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="setting-item">
                <div>
                  <div className="setting-title">Manual Sync</div>
                  <div className="setting-desc">Force push or pull from Drive</div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button className="btn" onClick={handlePull} disabled={syncStatus !== 'Connected' || isSyncing}>
                    {isSyncing ? 'Syncing...' : 'Pull'}
                  </button>
                  <button className="btn" onClick={handlePush} disabled={syncStatus !== 'Connected' || isSyncing}>
                    {isSyncing ? 'Syncing...' : 'Push'}
                  </button>
                </div>
              </div>
            </div>

            <div className="settings-group" style={{ marginBottom: 0 }}>
              <h2>Local Data</h2>
              <div className="setting-item" style={{ alignItems: 'center' }}>
                <div>
                  <div className="setting-title">Export JSON</div>
                  <div className="setting-desc">Download all your saved links</div>
                </div>
                <button className="btn" style={{ minWidth: '130px' }} onClick={handleExport}>Download JSON</button>
              </div>
              <div className="setting-item" style={{ alignItems: 'center' }}>
                <div>
                  <div className="setting-title">Import JSON</div>
                  <div className="setting-desc">Restore your saves from a backup file</div>
                </div>
                <input 
                  type="file" 
                  accept=".json" 
                  id="import-file" 
                  style={{ display: 'none' }} 
                  onChange={handleImport} 
                />
                <button 
                  className="btn" 
                  style={{ minWidth: '130px' }}
                  onClick={() => document.getElementById('import-file').click()}
                >
                  Upload JSON
                </button>
              </div>
              <div className="setting-item" style={{ alignItems: 'center' }}>
                <div>
                  <div className="setting-title">Clear Local Data</div>
                  <div className="setting-desc">Delete all saves from this browser</div>
                </div>
                <button className="btn btn-danger" style={{ minWidth: '130px' }} onClick={handleClear}>Clear Data</button>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div>
            <div className="settings-group" style={{ marginBottom: 0, height: '100%' }}>
              <h2>Platforms</h2>
            <div className="setting-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '12px' }}>
              <div className="setting-desc" style={{ marginBottom: '8px' }}>
                Manage domains to automatically categorize saved links.
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', width: '100%', alignItems: 'center' }}>
                <input 
                  type="text" 
                  placeholder="Domain (e.g. reddit.com)" 
                  value={newPlatformDomain} 
                  onChange={(e) => setNewPlatformDomain(e.target.value)}
                  style={{ flex: '1 1 200px', padding: '10px', background: 'var(--input-bg)', border: '1px solid var(--border-color)', borderRadius: '6px', color: 'var(--text-primary)' }}
                />
                <input 
                  type="text" 
                  placeholder="Label (e.g. Reddit)" 
                  value={newPlatformLabel} 
                  onChange={(e) => setNewPlatformLabel(e.target.value)}
                  style={{ flex: '1 1 200px', padding: '10px', background: 'var(--input-bg)', border: '1px solid var(--border-color)', borderRadius: '6px', color: 'var(--text-primary)' }}
                />
                <div style={{ display: 'flex', alignItems: 'center', background: 'var(--input-bg)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '5px' }}>
                  <input 
                    type="color" 
                    value={newPlatformColor} 
                    onChange={(e) => setNewPlatformColor(e.target.value)}
                    style={{ width: '30px', height: '30px', padding: '0', border: 'none', borderRadius: '4px', cursor: 'pointer', background: 'transparent' }}
                    title="Platform Color"
                  />
                  <input
                    type="text"
                    value={newPlatformColor}
                    onChange={(e) => setNewPlatformColor(e.target.value)}
                    placeholder="#HEX"
                    style={{ width: '70px', padding: '5px', background: 'transparent', border: 'none', color: 'var(--text-primary)', outline: 'none' }}
                  />
                </div>
                <button className="btn" style={{ flexShrink: 0 }} onClick={handleAddPlatform} disabled={!newPlatformDomain || !newPlatformLabel}>Add Platform</button>
              </div>
              
              {customPlatforms.length > 0 && (
                <div style={{ 
                  width: '100%', 
                  marginTop: '24px', 
                  display: 'grid', 
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', 
                  gap: '16px' 
                }}>
                  {customPlatforms.map((cp, idx) => (
                    <div key={idx} className="platform-tile" style={{ 
                      position: 'relative',
                      display: 'flex', 
                      flexDirection: 'column',
                      alignItems: 'center', 
                      justifyContent: 'center',
                      padding: '16px', 
                      background: `linear-gradient(to bottom right, ${cp.color || '#64748b'}20, transparent)`,
                      border: `1px solid ${cp.color || '#64748b'}`,
                      borderRadius: '12px',
                      textAlign: 'center'
                    }}>
                      <button 
                        className="delete-btn" 
                        onClick={() => handleRemovePlatform(idx)} 
                        title="Remove"
                        style={{ position: 'absolute', top: '4px', right: '4px' }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                      </button>
                      <img 
                        src={`https://www.google.com/s2/favicons?domain=${cp.domain}&sz=32`} 
                        alt={cp.label}
                        style={{ width: '32px', height: '32px', borderRadius: '8px', marginBottom: '8px', backgroundColor: '#fff', padding: '2px' }} 
                      />
                      <strong style={{ color: 'var(--text-primary)', fontSize: '14px', marginBottom: '4px' }}>{cp.label}</strong>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '11px', wordBreak: 'break-all' }}>{cp.domain}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        </div>
      </main>
    </div>
  );
}
