import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

export const Dashboard = ({ data, loading, customPlatforms, theme, toggleTheme }: any) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [viewLink, setViewLink] = useState<any>(null);
  const [agentLogs, setAgentLogs] = useState<any[]>([]);
  const [activeModalTab, setActiveModalTab] = useState('content');

  useEffect(() => {
    if (viewLink) {
      setActiveModalTab('content');
    }
  }, [viewLink]);

  useEffect(() => {
    if (viewLink && (viewLink.source === 'youtube' || viewLink.source === 'instagram')) {
      fetch(`http://localhost:8000/links/${viewLink.id}/logs`)
        .then(res => res.json())
        .then(logs => setAgentLogs(logs))
        .catch(err => console.error(err));
    } else {
      setAgentLogs([]);
    }
  }, [viewLink]);

  const filteredLinks = data.filter(l => {
    if (category !== 'all' && (l.source || '').toLowerCase() !== category) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        l.title?.toLowerCase().includes(q) ||
        l.url?.toLowerCase().includes(q) ||
        l.note?.toLowerCase().includes(q) ||
        l.tags?.some((t: string) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const uniqueLabels: any[] = [];
  const labelSet = new Set();
  (customPlatforms || []).forEach((cp: any) => {
    const l = cp.label.toLowerCase();
    if (!labelSet.has(l)) {
      labelSet.add(l);
      uniqueLabels.push(cp);
    }
  });

  const formatTextFragment = (text: string) => {
    const words = text.trim().split(/\s+/);
    if (words.length <= 6) return encodeURIComponent(text.trim());
    const start = words.slice(0, 4).join(' ');
    const end = words.slice(-4).join(' ');
    return `${encodeURIComponent(start)},${encodeURIComponent(end)}`;
  };

  const handleDelete = async (id: string) => {
    if (confirm("Delete this save?")) {
      try {
        await fetch(`http://localhost:8000/links/${id}`, { method: 'DELETE' });
        // The App.tsx has a polling interval, but we could trigger an immediate refresh if we had a callback
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleDeleteSnippet = (snippetIndex: number) => {
    if (!viewLink) return;
    const updatedSnippets = viewLink.snippets.filter((_: any, i: number) => i !== snippetIndex);
    const updatedLink = { ...viewLink, snippets: updatedSnippets };
    setViewLink(updatedLink);
    window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_UPDATE_LINK', { detail: updatedLink }));
    setTimeout(() => window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_REQUEST_DATA')), 100);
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
          <Link to="/settings" className="nav-item">Settings & Sync</Link>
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
            {loading ? (
               <div style={{ color: '#64748b' }}>Loading...</div>
            ) : filteredLinks.length === 0 ? (
              <div style={{ color: '#64748b' }}>No saves found.</div>
            ) : (
              filteredLinks.map((link: any) => {
                const platformConf = customPlatforms.find((p: any) => p.label.toLowerCase() === (link.source || '').toLowerCase());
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
                    
                    {link.multimedia && link.multimedia.length > 0 ? (
                      <div className="card-thumbnail-wrapper" style={{ width: 'calc(100% + 32px)', margin: '16px -16px 0', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                        <img 
                          src={link.multimedia[0].url} 
                          alt="Thumbnail" 
                          style={{ width: '100%', display: 'block', maxHeight: '250px', objectFit: 'cover' }} 
                          loading="lazy" 
                          onError={(e: any) => {
                            const wrapper = e.target.closest('.card-thumbnail-wrapper');
                            if (wrapper) wrapper.style.display = 'none';
                          }}
                        />
                      </div>
                    ) : link.thumbnail ? (
                       <div className="card-thumbnail-wrapper" style={{ width: 'calc(100% + 32px)', margin: '16px -16px 0', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                        <img 
                          src={link.thumbnail} 
                          alt="Thumbnail" 
                          style={{ width: '100%', display: 'block', maxHeight: '250px', objectFit: 'cover' }} 
                          loading="lazy" 
                          onError={(e: any) => {
                            const wrapper = e.target.closest('.card-thumbnail-wrapper');
                            if (wrapper) wrapper.style.display = 'none';
                          }}
                        />
                      </div>
                    ) : null}

                  {link.note && (
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '12px', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', borderLeft: '2px solid #64748b', paddingLeft: '8px' }}>
                      {link.note}
                    </div>
                  )}
                  
                  {link.ai_summary && (
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '12px', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', borderLeft: '2px solid #8b5cf6', paddingLeft: '8px', fontStyle: 'italic' }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px', verticalAlign: 'text-top' }}><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
                      {link.ai_summary}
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
                      const displayTags = (link.tags || []).filter((t: string) => t.toLowerCase() !== 'instagram' && t.toLowerCase() !== 'instagram reels' && t.toLowerCase() !== 'reels');
                      return (
                        <>
                          {displayTags.slice(0, 4).map((t: string, i: number) => <span key={i} className="tag">{t}</span>)}
                          {displayTags.length > 4 && <span className="tag" style={{ background: 'var(--input-bg)', color: 'var(--text-secondary)' }}>+{displayTags.length - 4}</span>}
                        </>
                      );
                    })()}
                  </div>
                  <div className="card-date" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                    {new Date(link.updated_at || link.saved_at || link.created_at).toLocaleString(undefined, {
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

            {(viewLink.multimedia && viewLink.multimedia.length > 0) ? (
              <div style={{ marginBottom: '20px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'center', background: '#000' }}>
                <img src={viewLink.multimedia[0].url} alt="Media" style={{ maxWidth: '100%', maxHeight: '400px', display: 'block' }} loading="lazy" />
              </div>
            ) : viewLink.thumbnail ? (
              <div style={{ marginBottom: '20px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'center', background: '#000' }}>
                <img src={viewLink.thumbnail} alt="Thumbnail" style={{ maxWidth: '100%', maxHeight: '400px', display: 'block' }} loading="lazy" />
              </div>
            ) : null}

            <div style={{ display: 'flex', gap: '20px', borderBottom: '1px solid var(--border-color)', marginBottom: '20px' }}>
              <button 
                onClick={() => setActiveModalTab('content')} 
                style={{ background: 'none', border: 'none', color: activeModalTab === 'content' ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: activeModalTab === 'content' ? '600' : 'normal', padding: '0 0 8px 0', borderBottom: activeModalTab === 'content' ? '2px solid #8b5cf6' : '2px solid transparent', cursor: 'pointer', fontSize: '14px' }}
              >
                Content
              </button>
              <button 
                onClick={() => setActiveModalTab('logs')} 
                style={{ background: 'none', border: 'none', color: activeModalTab === 'logs' ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: activeModalTab === 'logs' ? '600' : 'normal', padding: '0 0 8px 0', borderBottom: activeModalTab === 'logs' ? '2px solid #f59e0b' : '2px solid transparent', cursor: 'pointer', fontSize: '14px' }}
              >
                Agent Logs {agentLogs.length > 0 ? `(${agentLogs.length})` : ''}
              </button>
            </div>

            {activeModalTab === 'content' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                  {/* Column 1: Notes and Summaries */}
                  <div>
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Personal Note</h4>
                      {viewLink.note ? (
                        <div style={{ background: 'var(--input-bg)', padding: '16px', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', borderLeft: '3px solid #64748b' }}>
                          {viewLink.note}
                        </div>
                      ) : (
                        <div style={{ padding: '16px', border: '1px dashed var(--border-color)', borderRadius: '8px', color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center' }}>No personal note added</div>
                      )}
                    </div>
                    
                    {viewLink.ai_summary && (
                      <div style={{ marginBottom: '20px' }}>
                        <h4 style={{ fontSize: '12px', color: '#8b5cf6', textTransform: 'uppercase', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
                          AI Summary
                        </h4>
                        <div style={{ background: 'rgba(139, 92, 246, 0.05)', padding: '16px', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', borderLeft: '3px solid #8b5cf6', fontStyle: 'italic' }}>
                          {viewLink.ai_summary}
                        </div>
                      </div>
                    )}

                    {viewLink.comments_summary && (
                      <div style={{ marginBottom: '20px' }}>
                        <h4 style={{ fontSize: '12px', color: '#06b6d4', textTransform: 'uppercase', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                          Comments Sentiment
                        </h4>
                        <div style={{ background: 'rgba(6, 182, 212, 0.05)', padding: '16px', borderRadius: '8px', color: 'var(--text-primary)', fontSize: '14px', borderLeft: '3px solid #06b6d4', fontStyle: 'italic' }}>
                          {viewLink.comments_summary}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Column 2: Snippets */}
                  <div>
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Snippets</h4>
                      {viewLink.snippets && viewLink.snippets.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          {viewLink.snippets.map((snip: any, idx: number) => (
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
                  </div>
                </div>

                <div style={{ marginTop: '12px', marginBottom: '10px' }}>
                  <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Tags</h4>
                  {viewLink.tags && viewLink.tags.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <span className="tag" style={{ background: '#64748b', color: '#fff' }}>{viewLink.source}</span>
                      {viewLink.tags.map((t: string, i: number) => <span key={i} className="tag">{t}</span>)}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <span className="tag" style={{ background: '#64748b', color: '#fff' }}>{viewLink.source}</span>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '13px', padding: '2px 0' }}>No extra tags</span>
                    </div>
                  )}
                </div>
              </>
            )}

            {activeModalTab === 'logs' && (
              <>
                {agentLogs && agentLogs.length > 0 ? (
                  <div style={{ marginBottom: '20px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {agentLogs.map((log: any, idx: number) => (
                        <div key={idx} style={{ background: 'var(--input-bg)', padding: '12px', borderRadius: '8px', borderLeft: '3px solid #f59e0b', fontSize: '13px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <strong style={{ color: '#f59e0b' }}>Step: {log.step}</strong>
                            <span style={{ color: 'var(--text-secondary)' }}>{new Date(log.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <div style={{ marginBottom: '4px', color: 'var(--text-primary)' }}><strong>Action:</strong> {log.action}</div>
                          <div style={{ color: 'var(--text-secondary)', background: 'var(--bg-primary)', padding: '8px', borderRadius: '4px', marginTop: '8px', fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                            {log.result}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: '24px', border: '1px dashed var(--border-color)', borderRadius: '8px', color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center' }}>No agent logs found for this item.</div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
