import React, { useState, useEffect } from 'react';
import { getLinks, deleteLink, saveLink } from '../../lib/storage';
import { DEFAULT_PLATFORMS } from '../../lib/utils';
import './Dashboard.css';

export default function Dashboard() {
  const [links, setLinks] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [customPlatforms, setCustomPlatforms] = useState(DEFAULT_PLATFORMS);
  const [theme, setTheme] = useState('dark');
  const [viewLink, setViewLink] = useState(null);

  useEffect(() => {
    loadLinks();
    if (chrome && chrome.storage) {
      chrome.storage.local.get(['customPlatforms', 'theme'], (res) => {
        setCustomPlatforms(res.customPlatforms && res.customPlatforms.length > 0 ? res.customPlatforms : DEFAULT_PLATFORMS);
        const currentTheme = res.theme || 'dark';
        setTheme(currentTheme);
        document.body.setAttribute('data-theme', currentTheme);
      });
    }
    
    const handleStorageChange = (changes, area) => {
      if (area === 'local' && changes.links) {
        setLinks(changes.links.newValue || []);
      }
      if (area === 'local' && changes.customPlatforms) {
        setCustomPlatforms(changes.customPlatforms.newValue || []);
      }
    };
    
    if (chrome && chrome.storage) {
      chrome.storage.onChanged.addListener(handleStorageChange);
    }
    
    return () => {
      if (chrome && chrome.storage) {
        chrome.storage.onChanged.removeListener(handleStorageChange);
      }
    };
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.body.setAttribute('data-theme', nextTheme);
    chrome.storage.local.set({ theme: nextTheme });
  };

  const loadLinks = async () => {
    const data = await getLinks();
    setLinks(data);
  };

  const handleDelete = async (id) => {
    if (confirm("Delete this save?")) {
      await deleteLink(id);
      loadLinks();
    }
  };

  const filteredLinks = links.filter(l => {
    if (category !== 'all' && l.source !== category) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        l.title?.toLowerCase().includes(q) ||
        l.url?.toLowerCase().includes(q) ||
        l.note?.toLowerCase().includes(q) ||
        l.tags?.some(t => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const uniqueLabels = [];
  const labelSet = new Set();
  customPlatforms.forEach(cp => {
    const l = cp.label.toLowerCase();
    if (!labelSet.has(l)) {
      labelSet.add(l);
      uniqueLabels.push(cp);
    }
  });

  const formatTextFragment = (text) => {
    const words = text.trim().split(/\s+/);
    if (words.length <= 6) return encodeURIComponent(text.trim());
    const start = words.slice(0, 4).join(' ');
    const end = words.slice(-4).join(' ');
    return `${encodeURIComponent(start)},${encodeURIComponent(end)}`;
  };

  const handleDeleteSnippet = async (snippetIndex) => {
    if (!viewLink) return;
    const updatedSnippets = viewLink.snippets.filter((_, i) => i !== snippetIndex);
    const updatedLink = { ...viewLink, snippets: updatedSnippets };
    await saveLink(updatedLink);
    setViewLink(updatedLink);
    loadLinks(); // Refresh main list
  };

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="logo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22h14a2 2 0 0 0 2-2V7.5L14.5 2H6a2 2 0 0 0-2 2v4"/><polyline points="14 2 14 8 20 8"/><path d="M2 15h10"/><path d="m9 18 3-3-3-3"/></svg>
          <span>Kosh</span>
        </div>
        
        <nav className="categories">
          <button className={`nav-item ${category === 'all' ? 'active' : ''}`} onClick={() => setCategory('all')}>All Saves</button>
          
          <div className="nav-section-title">Platforms</div>
          {uniqueLabels.map((cp, idx) => {
            const catValue = cp.label.toLowerCase();
            return (
              <button 
                key={idx} 
                className={`nav-item ${category === catValue ? 'active' : ''}`} 
                onClick={() => setCategory(catValue)}
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <img src={`https://www.google.com/s2/favicons?domain=${cp.domain}&sz=32`} style={{ width: '16px', height: '16px', borderRadius: '4px', filter: category === catValue ? 'none' : 'grayscale(100%)', opacity: category === catValue ? 1 : 0.7 }} alt="" />
                {cp.label}
              </button>
            )
          })}
          
          <div className="nav-section-title" style={{ marginTop: '20px' }}>Settings</div>
          <button className="nav-item" onClick={() => {
            if (chrome && chrome.tabs) {
              chrome.tabs.create({ url: chrome.runtime.getURL('src/pages/options/index.html') });
            }
          }}>Settings & Sync</button>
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
          <h1 className="category-title">{category === 'all' ? 'All Saves' : category}</h1>
          <div className="search-bar">
            <input 
              type="text" 
              placeholder="Search title, URL, note, tags..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </header>
        
        <div className="scroll-container">
          <div className="grid-container">
            {filteredLinks.length === 0 ? (
              <div style={{ color: '#64748b' }}>No saves found.</div>
            ) : (
              filteredLinks.map(link => {
                const platformConf = customPlatforms.find(p => p.label.toLowerCase() === (link.source || '').toLowerCase());
                const pColor = platformConf?.color || '#64748b';
                let fallbackDomain = 'google.com';
                try {
                  if (link.url) fallbackDomain = new URL(link.url).hostname;
                } catch(e) {}
                const pDomain = platformConf?.domain || fallbackDomain;

                return (
                  <div key={link.id} className="card" style={{ 
                    borderColor: pColor,
                    background: `linear-gradient(to bottom right, ${pColor}15, transparent)`
                  }}>
                    <button className="delete-btn" onClick={() => handleDelete(link.id)} title="Delete">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                    </button>
                    <div className="card-title" style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                      <img src={`https://www.google.com/s2/favicons?domain=${pDomain}&sz=32`} style={{ width: '20px', height: '20px', borderRadius: '4px', marginTop: '2px', backgroundColor: '#fff', padding: '1px' }} alt="" />
                      <a href={link.url} target="_blank" rel="noreferrer" style={{ flex: 1, color: 'inherit', textDecoration: 'none', display: 'flex', alignItems: 'flex-start', gap: '6px', lineHeight: 1.4, wordBreak: 'break-word' }}>
                        {link.title}
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5, flexShrink: 0, marginTop: '3px' }}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                      </a>
                    </div>
                    
                    {link.thumbnail && (
                      <div className="card-thumbnail-wrapper" style={{ width: 'calc(100% + 32px)', margin: '16px -16px 0', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                        <img 
                          src={link.thumbnail} 
                          alt="Thumbnail" 
                          style={{ width: '100%', display: 'block', maxHeight: '250px', objectFit: 'cover' }} 
                          loading="lazy" 
                          onError={(e) => {
                            // If thumbnail fails to load (e.g. expired CDN URL), hide the entire wrapper
                            const wrapper = e.target.closest('.card-thumbnail-wrapper');
                            if (wrapper) wrapper.style.display = 'none';
                          }}
                        />
                      </div>
                    )}

                  {link.note && (
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '12px', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {link.note}
                    </div>
                  )}

                  {link.snippets && link.snippets.length > 0 && (
                    <div style={{ fontSize: '12px', color: 'var(--text-primary)', marginTop: '12px', padding: '12px', background: 'var(--input-bg)', borderRadius: '6px', borderLeft: `2px solid ${pColor}`, fontStyle: 'italic', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      "{link.snippets[0].text}"
                    </div>
                  )}
                  
                  <div className="card-meta" style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
                  <div className="card-tags" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {(() => {
                      const displayTags = (link.tags || []).filter(t => t.toLowerCase() !== 'instagram' && t.toLowerCase() !== 'instagram reels' && t.toLowerCase() !== 'reels');
                      return (
                        <>
                          {displayTags.slice(0, 4).map((t, i) => <span key={i} className="tag">{t}</span>)}
                          {displayTags.length > 4 && <span className="tag" style={{ background: 'var(--input-bg)', color: 'var(--text-secondary)' }}>+{displayTags.length - 4}</span>}
                        </>
                      );
                    })()}
                  </div>
                  <div className="card-date" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                    {new Date(link.updated_at || link.saved_at).toLocaleString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                      hour12: true
                    })}
                  </div>
                </div>
                <div className="card-actions" style={{ display: 'flex', gap: '8px', marginTop: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                  <button className="card-action-btn" onClick={() => setViewLink(link)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    View
                  </button>
                  <button className="card-action-btn" onClick={() => window.open(link.url + (link.url.includes('?') ? '&' : '?') + 'kosh_edit=true', '_blank')}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                    Edit
                  </button>
                </div>
              </div>
              );
            })
          )}
          </div>
        </div>
      </main>
      {/* View Modal */}
      {viewLink && (
        <div className="kosh-modal-overlay" onClick={() => setViewLink(null)} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }}>
          <div className="kosh-modal" onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '12px', width: '500px', maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
              <h2 style={{ margin: 0, fontSize: '18px', color: 'var(--text-primary)', lineHeight: 1.4 }}>{viewLink.title}</h2>
              <button onClick={() => setViewLink(null)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '20px' }}>&times;</button>
            </div>
            
            <a href={viewLink.url} target="_blank" rel="noreferrer" style={{ color: '#8b5cf6', textDecoration: 'none', fontSize: '13px', wordBreak: 'break-all', display: 'block', marginBottom: '20px' }}>
              {viewLink.url}
            </a>

            {viewLink.thumbnail && (
              <div style={{ marginBottom: '20px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'center', background: '#000' }}>
                <img src={viewLink.thumbnail} alt="Thumbnail" style={{ maxWidth: '100%', maxHeight: '400px', display: 'block' }} loading="lazy" />
              </div>
            )}

            <div style={{ marginBottom: '20px' }}>
              <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Note</h4>
              {viewLink.note ? (
                <div style={{ background: 'var(--input-bg)', padding: '16px', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', borderLeft: '3px solid #64748b' }}>
                  {viewLink.note}
                </div>
              ) : (
                <div style={{ padding: '16px', border: '1px dashed var(--border-color)', borderRadius: '8px', color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center' }}>No note added</div>
              )}
            </div>

            <div style={{ marginBottom: '20px' }}>
              <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Snippets</h4>
              {viewLink.snippets && viewLink.snippets.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {viewLink.snippets.map((snip, idx) => (
                    <div key={idx} style={{ background: 'rgba(139, 92, 246, 0.1)', padding: '16px', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', borderLeft: '3px solid #8b5cf6' }}>
                      <div style={{ fontStyle: 'italic', marginBottom: '12px' }}>"{snip.text}"</div>
                      <div style={{ display: 'flex', gap: '12px' }}>
                        <a 
                          href={`${viewLink.url}#:~:text=${formatTextFragment(snip.text)}`} 
                          target="_blank" 
                          rel="noreferrer"
                          style={{ fontSize: '12px', color: '#8b5cf6', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                          View on Website
                        </a>
                        <button 
                          onClick={() => handleDeleteSnippet(idx)} 
                          style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '12px', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: '16px', border: '1px dashed var(--border-color)', borderRadius: '8px', color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center' }}>No snippets captured</div>
              )}
            </div>

            <div style={{ marginBottom: '20px' }}>
              <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Tags</h4>
              {viewLink.tags && viewLink.tags.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <span className="tag" style={{ background: '#64748b', color: '#fff' }}>{viewLink.source}</span>
                  {viewLink.tags.map((t, i) => <span key={i} className="tag">{t}</span>)}
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <span className="tag" style={{ background: '#64748b', color: '#fff' }}>{viewLink.source}</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '13px', padding: '2px 0' }}>No extra tags</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
