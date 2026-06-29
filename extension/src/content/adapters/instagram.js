// Instagram Platform Adapter for Kosh

export const initInstagramAdapter = () => {
  console.log("Kosh: Initializing Instagram Adapter (Dedicated Layouts)");

  // State
  window.__koshActivePostUrl = '';
  window.__koshActivePostTitle = 'Instagram Post';
  window.__koshActivePostCaption = '';
  window.__koshActivePostMultimedia = [];
  window.__koshActivePostTags = [];
  window.__koshActiveDomainMetadata = {};

  // Helper to extract hashtags
  const extractHashtags = (text) => {
    if (!text) return [];
    // Regex to match hashtags (handles multiple languages and emojis if they don't break word boundaries)
    const matches = text.match(/#[\w\u0590-\u05ff]+/g) || [];
    return matches.map(tag => tag.substring(1).toLowerCase());
  };

  // Helper to extract comma-separated tags enclosed in brackets [a, b, c]
  const extractBracketTags = (text) => {
    if (!text) return [];
    const tags = [];
    const matches = text.match(/\[(.*?)\]/g) || [];
    for (const match of matches) {
      const inner = match.substring(1, match.length - 1);
      const splitTags = inner.split(',').map(t => t.trim().toLowerCase()).filter(t => t && t !== 'keywords ->');
      tags.push(...splitTags);
    }
    return tags;
  };

  const getActiveContainer = (isReel) => {
    if (isReel) {
      const videos = Array.from(document.querySelectorAll('video'));
      let maxVisibleHeight = 0;
      let activeVideo = null;
      for (const v of videos) {
        const rect = v.getBoundingClientRect();
        const visibleHeight = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
        if (visibleHeight > maxVisibleHeight) {
          maxVisibleHeight = visibleHeight;
          activeVideo = v;
        }
      }
      if (activeVideo) {
        let curr = activeVideo;
        while (curr && curr.tagName !== 'MAIN' && curr.tagName !== 'BODY') {
          if (curr.getBoundingClientRect().height > 400) {
            return curr;
          }
          curr = curr.parentElement;
        }
      }
    }
    return document.querySelector('main') || document.body;
  };

  // Main Extraction Engine
  const extractPostData = (container, layoutType) => {
    let caption = '';
    let author = '';
    let thumbnail = '';

    window.__koshActivePostUrl = window.location.href;

    const ogUrl = document.querySelector('meta[property="og:url"]');
    const currentUrlBase = window.location.href.split('?')[0].replace(/\/$/, '').replace('/reels/', '/reel/');
    const ogUrlBase = ogUrl && ogUrl.content ? ogUrl.content.split('?')[0].replace(/\/$/, '').replace('/reels/', '/reel/') : '';
    
    // Instagram sometimes includes the username in the og:url (e.g., /username/reel/ID) 
    // but omits it in the browser URL (e.g., /reel/ID). We just need to compare the Post IDs!
    const currentId = currentUrlBase.split('/').pop();
    const ogId = ogUrlBase.split('/').pop();
    
    const isMetaFresh = Boolean(currentId && ogId && currentId === ogId);
    
    let keywordsText = '';
    let metaKeywords = [];

    console.log(`[Kosh Insta] Current ID: ${currentId} | OG ID: ${ogId}`);
    console.log(`[Kosh Insta] Is Meta Fresh? ${isMetaFresh}`);

    if (isMetaFresh) {
      console.log('[Kosh Insta] Using Meta Tag Extraction');
      // --- META TAG EXTRACTION ---
      const twitterTitle = document.querySelector('meta[name="twitter:title"]');
      console.log(`[Kosh Insta] twitter:title ->`, twitterTitle ? twitterTitle.content : 'NOT FOUND');
      
      if (twitterTitle && twitterTitle.content) {
        const match = twitterTitle.content.match(/\(@([^)]+)\)/);
        if (match && match[1]) {
          author = match[1];
        } else {
          const parts = twitterTitle.content.split('•');
          if (parts[0]) {
            const atMatch = parts[0].match(/@([\w._]+)/);
            author = atMatch ? atMatch[1] : parts[0].trim();
          }
        }
      }

      const ogTitle = document.querySelector('meta[property="og:title"]');
      console.log(`[Kosh Insta] og:title ->`, ogTitle ? ogTitle.content : 'NOT FOUND');
      
      if (ogTitle && ogTitle.content) {
        const content = ogTitle.content;
        
        if (!author) {
          // e.g. "@squad_whit on Instagram: &quot;🎧&quot;"
          const authorMatch = content.match(/@([\w._]+)\s+on\s+Instagram/i) || content.match(/^([\w._]+)\s+on\s+Instagram/i);
          if (authorMatch && authorMatch[1]) {
            author = authorMatch[1];
          }
        }

        const unescaped = content.replace(/&quot;/g, '"');
        const firstQuote = unescaped.indexOf('"');
        const lastQuote = unescaped.lastIndexOf('"');
        
        if (firstQuote !== -1 && lastQuote !== -1 && lastQuote > firstQuote) {
          caption = unescaped.substring(firstQuote + 1, lastQuote).trim();
        } else {
          const parts = unescaped.split(/ on Instagram:\s*/i);
          if (parts.length > 1) {
            caption = parts[1].replace(/^"|"$/g, '').trim();
          }
        }
      }

      // Override with meta[name="description"] which is often more reliable for the full caption
      const descMeta = document.querySelector('meta[name="description"]');
      console.log(`[Kosh Insta] meta description ->`, descMeta ? descMeta.content : 'NOT FOUND');
      
      if (descMeta && descMeta.content) {
        const content = descMeta.content;
        const unescaped = content.replace(/&quot;/g, '"');
        const firstQuote = unescaped.indexOf('"');
        const lastQuote = unescaped.lastIndexOf('"');
        
        if (firstQuote !== -1 && lastQuote !== -1 && lastQuote > firstQuote) {
          // Extracts the actual caption out of: '102 likes, 4 comments - username: "caption..."'
          const extractedDesc = unescaped.substring(firstQuote + 1, lastQuote).trim();
          if (extractedDesc) {
             caption = extractedDesc;
          }
        }
      }

      const keywordsMeta = document.querySelector('meta[name="keywords"]');
      console.log(`[Kosh Insta] meta keywords ->`, keywordsMeta ? keywordsMeta.content : 'NOT FOUND');
      
      if (keywordsMeta && keywordsMeta.content) {
        metaKeywords = keywordsMeta.content.split(',')
          .map(k => k.trim().toLowerCase())
          .filter(k => k && k !== 'instagram' && k !== 'instagram reels' && k !== 'reels');
          
        if (metaKeywords.length > 0) {
          keywordsText = `\n\nKeywords -> [${metaKeywords.join(', ')}]`;
        }
      }
    } else {
      console.log('[Kosh Insta] Using DOM Fallback Extraction');
      // --- DOM FALLBACK EXTRACTION ---
      const allLinks = Array.from(container.querySelectorAll('a[href^="/"]'));
      const authorLink = allLinks.find(a => {
        const text = a.textContent.trim();
        const href = a.getAttribute('href');
        return text && text.length > 1 && !text.includes(' ') && (href === `/${text}/` || href === `/${text}`);
      });
      if (authorLink) author = authorLink.textContent.trim();

      const textBlocks = Array.from(container.querySelectorAll('h1[dir="auto"], span[dir="auto"], div[dir="auto"]'));
      let maxLen = 0;
      for (const block of textBlocks) {
        const text = (block.innerText || block.textContent).trim();
        const lower = text.toLowerCase();
        if (text.length > maxLen && !lower.startsWith('liked by') && !lower.match(/views?$/) && !lower.match(/likes?$/) && !lower.match(/comments?$/)) {
          caption = text;
          maxLen = text.length;
        }
      }
      
      if (caption) {
        if (author && caption.startsWith(author)) {
          caption = caption.substring(author.length).trim();
        }
        caption = caption.replace(/^(Edited\s*·\s*)?[\d]+\s*[smhdwy]\n*/i, '').trim();
      }
    }

    // 5. Thumbnail Extraction
    // Avoid og:image initially because Instagram bakes a giant play button into it for Reels
    if (layoutType === 'reel') {
      const video = container.querySelector('video');
      if (video && video.poster) {
        thumbnail = video.poster;
      }
    }
    
    if (!thumbnail) {
      const imgs = Array.from(container.querySelectorAll('img'));
      const postImg = imgs.find(img => {
        const alt = (img.alt || '').toLowerCase();
        return !alt.includes('profile') && !alt.includes('logo') && (img.width > 150 || img.naturalWidth > 150 || img.getAttribute('style')?.includes('object-fit'));
      });
      if (postImg) {
        thumbnail = postImg.src;
      }
    }
    
    // Final fallback to og:image
    if (!thumbnail) {
      const ogImage = document.querySelector('meta[property="og:image"]');
      console.log(`[Kosh Insta] og:image ->`, ogImage ? ogImage.content : 'NOT FOUND');
      if (ogImage && ogImage.content) {
        thumbnail = ogImage.content;
      }
    }

    window.__koshActivePostTitle = author ? `Instagram Post by @${author}` : 'Instagram Post';
    window.__koshActivePostCaption = caption + keywordsText;
    window.__koshActivePostMultimedia = thumbnail ? [{ type: 'image', url: thumbnail, alt: 'Instagram Post Image/Video' }] : [];
    window.__koshActiveDomainMetadata = { author, type: layoutType };
    
    // Merge regex-extracted hashtags + bracket-tags
    window.__koshActivePostTags = Array.from(new Set([
      ...extractHashtags(caption), 
      ...extractBracketTags(caption + keywordsText)
    ]));
    
    console.log('[Kosh Insta] Extraction Complete:', {
      title: window.__koshActivePostTitle,
      captionPreview: window.__koshActivePostCaption.substring(0, 50) + '...',
      multimedia: window.__koshActivePostMultimedia,
      tags: window.__koshActivePostTags,
      domain_metadata: window.__koshActiveDomainMetadata
    });
  };


  const executeExtraction = () => {
    const path = window.location.pathname;
    if (!path.startsWith('/p/') && !path.startsWith('/reels/') && !path.startsWith('/reel/')) {
      return;
    }

    const isReel = path.startsWith('/reels/') || path.startsWith('/reel/');
    const container = getActiveContainer(isReel);
    extractPostData(container, isReel ? 'reel' : 'post');
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('.kosh-btn-injected')) return;
    executeExtraction();
  });

  window.addEventListener('KOSH_PREPARE_DATA', () => {
    executeExtraction();
  });


  // Share Modal Injection (Only on /p/ and /reels/)
  const injectShareButton = () => {
    const path = window.location.pathname;
    if (!path.startsWith('/p/') && !path.startsWith('/reels/') && !path.startsWith('/reel/')) {
      return;
    }

    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog || dialog.dataset.koshInjected) return;

    const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT, null, false);
    let targetTextNode = null;
    let node;
    
    while ((node = walker.nextNode())) {
      const val = node.nodeValue.toLowerCase().trim();
      if (val === 'about this account' || val.includes('copy link')) {
        targetTextNode = node;
        break;
      }
    }

    if (!targetTextNode) return;

    // Identify the full-width button row to clone, not just the inner text span
    let itemWrapper = targetTextNode.parentElement.closest('button, [role="button"]') || targetTextNode.parentElement;
    let flexContainer = itemWrapper.parentElement;

    if (!flexContainer || !itemWrapper) return;

    dialog.dataset.koshInjected = "true";

    const isHorizontalMenu = targetTextNode.nodeValue.toLowerCase().includes('copy link');

    if (isHorizontalMenu) {
      flexContainer.style.overflowX = 'auto';
      flexContainer.style.overflowY = 'hidden';
      flexContainer.style.justifyContent = 'flex-start'; 
      Array.from(flexContainer.children).forEach(child => {
        child.style.flexShrink = '0';
      });
    }

    const koshWrapper = itemWrapper.cloneNode(true);
    if (isHorizontalMenu) koshWrapper.style.flexShrink = '0';
    koshWrapper.classList.add('kosh-btn-injected');
    
    // Replace the text
    const innerWalker = document.createTreeWalker(koshWrapper, NodeFilter.SHOW_TEXT, null, false);
    let innerNode;
    while ((innerNode = innerWalker.nextNode())) {
      const val = innerNode.nodeValue.toLowerCase().trim();
      if (val === 'about this account' || val.includes('copy link')) {
        innerNode.nodeValue = 'Kosh';
        break;
      }
    }

    koshWrapper.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      
      const event = new CustomEvent('KOSH_INLINE_CAPTURE', {
        detail: {
          url: window.__koshActivePostUrl || window.location.href,
          title: window.__koshActivePostTitle,
          note: window.__koshActivePostCaption,
          multimedia: window.__koshActivePostMultimedia,
          tags: window.__koshActivePostTags || [],
          domain_metadata: window.__koshActiveDomainMetadata || {},
          source: 'Instagram'
        }
      });
      window.dispatchEvent(event);
      
      const closeBtn = dialog.querySelector('svg[aria-label="Close"]');
      if (closeBtn) {
        closeBtn.closest('button')?.click();
      } else {
        const anyCloseBtn = dialog.querySelector('button');
        if (anyCloseBtn) anyCloseBtn.click();
      }
    });

    // Try finding the SVG wrapper in the native button
    let nativeIconWrapper = null;
    const svgs = itemWrapper.querySelectorAll('svg');
    if (svgs.length > 0) {
      nativeIconWrapper = svgs[0].parentElement;
    }

    if (nativeIconWrapper) {
      const koshIconWrapper = koshWrapper.querySelectorAll('svg')[0]?.parentElement;
      if (koshIconWrapper) {
        koshIconWrapper.innerHTML = `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
          </svg>
        `;
      }
    }

    flexContainer.appendChild(koshWrapper);
  };

  const observer = new MutationObserver((mutations) => {
    for (let m of mutations) {
      if (m.addedNodes.length > 0) {
        injectShareButton();
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
};
