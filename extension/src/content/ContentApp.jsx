import React, { useState, useEffect, useRef } from 'react';
import { saveLink, getLinks } from '../lib/storage';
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
  const [thumbnail, setThumbnail] = useState('');
  const [saving, setSaving] = useState(false);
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
        setSnippets(existing && existing.snippets ? existing.snippets : []);
        setTagsArray(existing && existing.tags ? existing.tags : []);
        setNote(existing ? (existing.note || '') : '');
        setExistingId(existing ? existing.id : null);
        
        setSaving(false);
        setDialogOpen(true);
      };
      initializeEdit();
    }

    const openDialogFlow = async (targetUrl, titleOverride, incomingSnippet, incomingNote, incomingThumbnail, incomingTags) => {
      if (dialogOpenRef.current && urlRef.current === targetUrl) {
        // Dialog is already open FOR THIS POST. Only append snippet to preserve unsaved state.
        if (incomingSnippet) {
          setSnippets(prev => {
            if (!prev.find(s => s.text === incomingSnippet)) {
              return [...prev, { text: incomingSnippet, added_at: new Date().toISOString() }];
            }
            return prev;
          });
        }
        if (incomingNote && !note) {
          setNote(incomingNote);
        }
        if (incomingThumbnail && !thumbnail) {
          setThumbnail(incomingThumbnail);
        }
        if (incomingTags && incomingTags.length > 0) {
          setTagsArray(prev => Array.from(new Set([...prev, ...incomingTags])));
        }
      } else {
        // Dialog is closed. Fetch existing to check for duplicates and load data.
        const links = await getLinks();
        const existing = links.find(l => l.url === targetUrl);

        setUrl(targetUrl);
        setTitle(existing ? existing.title : (titleOverride || document.title));
        const existingSnippets = existing && existing.snippets ? existing.snippets : [];
        if (incomingSnippet && !existingSnippets.find(s => s.text === incomingSnippet)) {
          setSnippets([...existingSnippets, { text: incomingSnippet, added_at: new Date().toISOString() }]);
        } else {
          setSnippets(existingSnippets);
        }
        
        const mergedTags = Array.from(new Set([...(existing && existing.tags ? existing.tags : []), ...(incomingTags || [])]));
        setTagsArray(mergedTags);
        
        setNote(existing ? (existing.note || incomingNote || '') : (incomingNote || ''));
        setThumbnail(existing ? (existing.thumbnail || incomingThumbnail || '') : (incomingThumbnail || ''));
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
          const incomingNote = window.__koshActivePostCaption || '';
          const incomingThumbnail = window.__koshActivePostThumbnail || '';
          const incomingTags = window.__koshActivePostTags || [];

          await openDialogFlow(targetUrl, incomingTitle, incomingSnippet, incomingNote, incomingThumbnail, incomingTags);
          sendResponse({ success: true });
        })();
        return true; // Keep the message channel open for the async response
      }
    };

    const handleInlineCapture = (event) => {
      const { url, title, snippet, note, thumbnail, tags } = event.detail;
      openDialogFlow(url || window.location.href, title, snippet || '', note || '', thumbnail || '', tags || []);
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
    if (selection && !snippets.find(s => s.text === selection)) {
      setSnippets([...snippets, { text: selection, added_at: new Date().toISOString() }]);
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

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      await saveLink({
        id: existingId,
        url,
        title,
        note,
        tags: tagsArray,
        snippets: snippets,
        thumbnail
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
              <button className="kosh-close-btn" onClick={() => setDialogOpen(false)}>×</button>
            </div>
            
            <form onSubmit={handleSave} className="kosh-form">
              <div className="kosh-input-group">
                <label>Title</label>
                <input type="text" value={title} onChange={e => setTitle(e.target.value)} required />
              </div>
              
              <div className="kosh-input-group">
                <label>Note</label>
                <textarea placeholder="Add context..." value={note} onChange={e => setNote(e.target.value)} />
              </div>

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
                      <div className="kosh-snippet-text">"{snip.text}"</div>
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
