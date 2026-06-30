import React, { useState, useEffect, useRef } from 'react';
import { saveLink, getLinks } from '../lib/storage';
import { enrichLink } from '../lib/gemini';
import './ContentApp.css';

export default function ContentApp() {
  const [toastMessage, setToastMessage] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [snippets, setSnippets] = useState([]);
  const [tagsArray, setTagsArray] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [note, setNote] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [multimedia, setMultimedia] = useState([]);
  const [domainMetadata, setDomainMetadata] = useState({});
  const [saving, setSaving] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [enrichStatus, setEnrichStatus] = useState('');
  const [existingId, setExistingId] = useState(null);
  const [theme, setTheme] = useState('dark');
  const dialogOpenRef = useRef(false);
  const urlRef = useRef('');

  useEffect(() => {
    dialogOpenRef.current = dialogOpen;
  }, [dialogOpen]);

  useEffect(() => {
    urlRef.current = url;
  }, [url]);

  useEffect(() => {
    // Load theme
    if (chrome && chrome.storage) {
      chrome.storage.local.get('theme', (res) => {
        setTheme(res.theme || 'dark');
      });
    }

    // Auto-open if kosh_edit=true is in URL
    if (window.location.search.includes('kosh_edit=true')) {
      const targetUrl = window.location.href.replace(/[?&]kosh_edit=true/, '');
      window.history.replaceState({}, document.title, targetUrl);
      
      const initializeEdit = async () => {
        const links = await getLinks();
        const existing = links.find(l => l.url === targetUrl);

        setUrl(targetUrl);
        setTitle(existing ? existing.title : document.title);
        const existingData = existing && existing.data ? existing.data : {};
        setSnippets(existingData.snippets ? existingData.snippets : []);
        setTagsArray(existingData.tags ? existingData.tags : []);
        setNote(existingData.note || '');
        setAiSummary(existingData.ai_summary || '');
        setExistingId(existing ? existing.id : null);
        
        setSaving(false);
        setDialogOpen(true);
      };
      initializeEdit();
    }

    const openDialogFlow = async (targetUrl, titleOverride, incomingSnippet, incomingNote, incomingMultimedia, incomingTags, incomingDomainMeta) => {
      if (dialogOpenRef.current && urlRef.current === targetUrl) {
        // Dialog is already open FOR THIS POST. Only append snippet to preserve unsaved state.
        if (incomingSnippet) {
          setSnippets(prev => {
            if (!prev.find(s => s.content === incomingSnippet)) {
              return [...prev, { type: 'text', content: incomingSnippet, added_at: new Date().toISOString() }];
            }
            return prev;
          });
        }
        if (incomingNote && !note) {
          setNote(incomingNote);
        }
        if (incomingMultimedia && incomingMultimedia.length > 0) {
          setMultimedia(prev => {
             const updated = [...prev];
             incomingMultimedia.forEach(m => {
               if (!updated.find(existing => existing.url === m.url)) updated.push(m);
             });
             return updated;
          });
        }
        if (incomingTags && incomingTags.length > 0) {
          setTagsArray(prev => Array.from(new Set([...prev, ...incomingTags])));
        }
        if (incomingDomainMeta && Object.keys(incomingDomainMeta).length > 0) {
          setDomainMetadata(prev => ({ ...prev, ...incomingDomainMeta }));
        }
      } else {
        // Dialog is closed. Fetch existing to check for duplicates and load data.
        const links = await getLinks();
        const existing = links.find(l => l.url === targetUrl);

        setUrl(targetUrl);
        setTitle(existing ? existing.title : (titleOverride || document.title));
        
        const existingData = existing && existing.data ? existing.data : {};
        
        const existingSnippets = existingData.snippets ? existingData.snippets : [];
        if (incomingSnippet && !existingSnippets.find(s => s.content === incomingSnippet)) {
          setSnippets([...existingSnippets, { type: 'text', content: incomingSnippet, added_at: new Date().toISOString() }]);
        } else {
          setSnippets(existingSnippets);
        }
        
        const mergedTags = Array.from(new Set([...(existingData.tags ? existingData.tags : []), ...(incomingTags || [])]));
        setTagsArray(mergedTags);
        
        setNote(existingData.note || incomingNote || '');
        setAiSummary(existingData.ai_summary || '');
        
        const existingMedia = existingData.multimedia ? existingData.multimedia : [];
        const mergedMedia = [...existingMedia];
        if (incomingMultimedia) {
           incomingMultimedia.forEach(m => {
             if (!mergedMedia.find(existing => existing.url === m.url)) mergedMedia.push(m);
           });
        }
        setMultimedia(mergedMedia);

        setDomainMetadata(existingData.domain_metadata ? { ...existingData.domain_metadata, ...(incomingDomainMeta || {}) } : (incomingDomainMeta || {}));
        setExistingId(existing ? existing.id : null);
        
        setSaving(false);
        setDialogOpen(true);
      }
    };

    const handleMessage = (request, sender, sendResponse) => {
      if (request.action === 'OPEN_DIALOG') {
        (async () => {
          // Tell platform adapters to prepare data
          window.dispatchEvent(new CustomEvent('KOSH_PREPARE_DATA'));
          
          // Wait a moment for adapters to potentially click "more" buttons and extract DOM
          await new Promise(r => setTimeout(r, 300));

          const targetUrl = window.__koshActivePostUrl || request.data.url || window.location.href;
          const incomingTitle = window.__koshActivePostTitle || request.data.title || document.title;
          const incomingSnippet = request.data.snippet || '';
          const incomingNote = window.__koshActivePostCaption || window.__koshActivePostNote || '';
          const incomingMultimedia = window.__koshActivePostMultimedia || [];
          if (window.__koshActivePostThumbnail && incomingMultimedia.length === 0) {
            incomingMultimedia.push({ type: 'image', url: window.__koshActivePostThumbnail, alt: 'Thumbnail' });
          }
          const incomingTags = window.__koshActivePostTags || [];
          const incomingDomainMeta = window.__koshActiveDomainMetadata || {};

          await openDialogFlow(targetUrl, incomingTitle, incomingSnippet, incomingNote, incomingMultimedia, incomingTags, incomingDomainMeta);
          sendResponse({ success: true });
        })();
        return true; // Keep the message channel open for the async response
      }
    };

    const handleInlineCapture = (event) => {
      const { url, title, snippet, note, multimedia, thumbnail, tags, domain_metadata } = event.detail;
      const mediaToPass = multimedia || (thumbnail ? [{ type: 'image', url: thumbnail, alt: 'Thumbnail' }] : []);
      openDialogFlow(url || window.location.href, title, snippet || '', note || '', mediaToPass, tags || [], domain_metadata || {});
    };
    
    chrome.runtime.onMessage.addListener(handleMessage);
    window.addEventListener('KOSH_INLINE_CAPTURE', handleInlineCapture);
    
    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
      window.removeEventListener('KOSH_INLINE_CAPTURE', handleInlineCapture);
    };
  }, []);

  useEffect(() => {
    if (dialogOpen) {
      document.documentElement.style.transition = 'margin-right 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
      document.documentElement.style.marginRight = '400px';
    } else {
      document.documentElement.style.marginRight = '';
      setTimeout(() => {
        if (!dialogOpen) document.documentElement.style.transition = '';
      }, 300);
    }
  }, [dialogOpen]);

  const captureSelection = () => {
    const selection = window.getSelection().toString().trim();
    if (selection && !snippets.find(s => s.content === selection)) {
      setSnippets([...snippets, { type: 'text', content: selection, added_at: new Date().toISOString() }]);
    }
  };

  const scrollToSnippet = (text) => {
    // 1. Highlight all occurrences using CSS Custom Highlight API
    if ('highlights' in CSS) {
      const treeWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const ranges = [];
      let currentNode = treeWalker.nextNode();
      
      while (currentNode) {
        const nodeText = currentNode.nodeValue;
        let index = nodeText.indexOf(text);
        while (index >= 0) {
          const range = new Range();
          range.setStart(currentNode, index);
          range.setEnd(currentNode, index + text.length);
          ranges.push(range);
          index = nodeText.indexOf(text, index + 1);
        }
        currentNode = treeWalker.nextNode();
      }
      
      const highlight = new Highlight(...ranges);
      CSS.highlights.set('kosh-highlight', highlight);
    }

    // 2. Temporarily hide the Side Drawer so window.find doesn't find the snippet text inside the drawer itself
    const koshOverlay = document.querySelector('.kosh-modal-overlay');
    if (koshOverlay) {
      koshOverlay.style.visibility = 'hidden';
    }

    // 3. Cycle find (if not already selected, clear ranges to start from top)
    const currentSelection = window.getSelection().toString();
    if (currentSelection !== text) {
      window.getSelection().removeAllRanges();
    }
    
    window.find(text, false, false, true);

    // Restore Side Drawer visibility
    if (koshOverlay) {
      koshOverlay.style.visibility = 'visible';
    }
  };

  const handleAIEnhance = async () => {
    setEnriching(true);
    setEnrichStatus('Preparing data...');
    try {
      let pageText = '';
      let imageUrls = [];
      
      // If it's a generic link (little domain metadata), grab the active DOM text & images
      if (Object.keys(domainMetadata).length === 0) {
        pageText = document.body.innerText || '';
        imageUrls = Array.from(document.querySelectorAll('img'))
                         .map(img => img.src)
                         .filter(src => src && src.startsWith('http'))
                         .slice(0, 5);
      }
      
      const enriched = await enrichLink({
        url,
        title,
        tags: tagsArray,
        snippets,
        domain_metadata: domainMetadata
      }, pageText, imageUrls, (msg) => setEnrichStatus(msg));
      
      if (enriched) {
        if (enriched.title) setTitle(enriched.title);
        if (enriched.tags) setTagsArray(Array.from(new Set([...tagsArray, ...enriched.tags])));
        if (enriched.ai_summary) setAiSummary(enriched.ai_summary);
        showToast('✨ AI Enhancement applied!');
        setTimeout(() => setEnrichStatus(''), 3000); // Clear after success
      } else {
        // Leave the error message visible
        showToast('❌ Failed to enhance');
      }
    } catch(err) {
      console.error(err);
      setEnrichStatus('Error running AI enhancement');
      showToast('❌ Error running AI enhancement');
    } finally {
      setEnriching(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      await saveLink({
        id: existingId,
        url,
        title,
        note,
        ai_summary: aiSummary,
        tags: tagsArray,
        snippets: snippets,
        multimedia: multimedia,
        domain_metadata: domainMetadata
      });
      setDialogOpen(false);
      showToast('✅ Saved to Kosh');
    } catch(err) {
      console.error(err);
      showToast('❌ Error saving to Kosh');
    } finally {
      setSaving(false);
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage('');
    }, 2500);
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const val = tagInput.trim();
      if (val && !tagsArray.includes(val)) {
        setTagsArray([...tagsArray, val]);
      }
      setTagInput('');
    } else if (e.key === 'Backspace' && !tagInput && tagsArray.length > 0) {
      setTagsArray(tagsArray.slice(0, -1));
    }
  };

  const removeTag = (index) => {
    setTagsArray(tagsArray.filter((_, i) => i !== index));
  };

  return (
    <div className={`kosh-theme-wrapper theme-${theme}`}>
      {toastMessage && (
        <div className="kosh-toast">
          {toastMessage}
        </div>
      )}
      
      {dialogOpen && (
        <div className="kosh-modal-overlay" onClick={() => setDialogOpen(false)}>
          <div className="kosh-modal" onClick={e => e.stopPropagation()}>
            <div className="kosh-modal-header">
              <div className="kosh-logo">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22h14a2 2 0 0 0 2-2V7.5L14.5 2H6a2 2 0 0 0-2 2v4"/><polyline points="14 2 14 8 20 8"/><path d="M2 15h10"/><path d="m9 18 3-3-3-3"/></svg>
                <span>{existingId ? 'Edit saved link' : 'Save to Kosh'}</span>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button 
                  type="button" 
                  onClick={handleAIEnhance} 
                  disabled={enriching}
                  style={{ background: 'linear-gradient(135deg, #8b5cf6, #db2777)', border: 'none', color: '#fff', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>
                  {enriching ? 'Enhancing...' : 'Enhance'}
                </button>
                <button className="kosh-close-btn" onClick={() => setDialogOpen(false)}>×</button>
              </div>
            </div>
            
            <form onSubmit={handleSave} className="kosh-form">
              <div className="kosh-input-group">
                <label>Title</label>
                <input type="text" value={title} onChange={e => setTitle(e.target.value)} required />
              </div>
              
              <div className="kosh-input-group">
                <label>Note</label>
                <textarea placeholder="Add personal context..." value={note} onChange={e => setNote(e.target.value)} />
              </div>
              
              {aiSummary && (
                <div className="kosh-input-group">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#8b5cf6' }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
                    AI Summary
                  </label>
                  <div style={{ background: 'var(--input-bg)', padding: '12px', borderRadius: '8px', fontSize: '13px', fontStyle: 'italic', color: 'var(--text-secondary)', borderLeft: '2px solid #8b5cf6' }}>
                    {aiSummary}
                  </div>
                </div>
              )}

              <div className="kosh-input-group">
                <label>Tags</label>
                <div className="kosh-tag-input-container">
                  {tagsArray.map((t, idx) => (
                    <span key={idx} className="kosh-tag-pill">
                      {t}
                      <button type="button" onClick={() => removeTag(idx)}>&times;</button>
                    </span>
                  ))}
                  <input 
                    type="text" 
                    placeholder={tagsArray.length === 0 ? "Press enter to add tags" : ""} 
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                  />
                </div>
              </div>

              <div className="kosh-snippets-container" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label>Selected Snippets</label>
                {snippets.length > 0 ? (
                  snippets.map((snip, idx) => (
                    <div 
                      key={idx} 
                      className="kosh-snippet-preview" 
                      onClick={() => scrollToSnippet(snip.text)}
                      style={{ cursor: 'pointer' }}
                      title="Click to jump to text on page"
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px' }}>
                        <div className="kosh-snippet-label">Snippet {idx + 1}</div>
                        <button type="button" onClick={(e) => { e.stopPropagation(); setSnippets(snippets.filter((_, i) => i !== idx)); }} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '16px', lineHeight: 1 }}>&times;</button>
                      </div>
                      <div className="kosh-snippet-text">"{snip.content}"</div>
                    </div>
                  ))
                ) : (
                  <div style={{ padding: '24px', border: '1px dashed var(--border-color)', borderRadius: '8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center' }}>No snippets captured</div>
                    <button 
                      type="button" 
                      onClick={captureSelection}
                      style={{ background: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6', border: 'none', padding: '8px 16px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                      Capture Selection
                    </button>
                  </div>
                )}
              </div>
              
              {(enriching || enrichStatus) && (
                <div className="kosh-status-bar">
                  {enriching && <div className="kosh-spinner"></div>}
                  <span>{enrichStatus}</span>
                </div>
              )}
              
              <button type="submit" className={`kosh-btn-save ${saving ? 'saving' : ''}`} disabled={saving}>
                {saving ? 'Saving...' : (existingId ? 'Update Save' : 'Save to Kosh')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
