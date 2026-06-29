export const initMediumAdapter = () => {
  const extractHashtags = (text) => {
    if (!text) return [];
    const matches = text.match(/#[\w\u0590-\u05ff]+/g) || [];
    return matches.map(tag => tag.substring(1).toLowerCase());
  };

  const extractPostData = () => {
    let caption = '';
    let author = '';
    let thumbnail = '';
    let url = window.location.href;

    // 1. Author
    const authorMeta = document.querySelector('meta[name="author"]') || document.querySelector('meta[property="article:author"]');
    if (authorMeta && authorMeta.content) {
      author = authorMeta.content.split('/').pop().replace('@', '') || authorMeta.content;
    }
    
    // Fallback Author from DOM if Meta is a URL
    if (!author || author.startsWith('http')) {
       const authorDOM = document.querySelector('[data-testid="authorName"]');
       if (authorDOM) {
         author = authorDOM.textContent.trim();
       }
    }

    // 2. Caption / Description
    const descMeta = document.querySelector('meta[name="description"]') || document.querySelector('meta[property="og:description"]');
    if (descMeta && descMeta.content) {
      caption = descMeta.content;
    }

    // 3. Title
    let title = '';
    const titleMeta = document.querySelector('meta[property="og:title"]');
    if (titleMeta && titleMeta.content) {
      title = titleMeta.content;
    } else {
      title = document.title;
    }

    // 4. Thumbnail
    const imgMeta = document.querySelector('meta[property="og:image"]');
    if (imgMeta && imgMeta.content) {
      thumbnail = imgMeta.content;
    } else {
      const heroImage = document.querySelector('picture img');
      if (heroImage) thumbnail = heroImage.src;
    }

    window.__koshActivePostUrl = url;
    window.__koshActivePostTitle = title || (author ? `Medium Article by ${author}` : 'Medium Article');
    window.__koshActivePostCaption = caption;
    window.__koshActivePostMultimedia = thumbnail ? [{ type: 'image', url: thumbnail, alt: 'Medium Article Header' }] : [];
    
    // Find read time
    let readTime = '';
    const readTimeMeta = document.querySelector('meta[name="twitter:data1"]');
    if (readTimeMeta && readTimeMeta.content.includes('min read')) {
      readTime = readTimeMeta.content;
    }
    
    window.__koshActiveDomainMetadata = { author, readTime, type: 'article' };
    
    // Medium specific tags based on tags in page (sometimes in meta property="article:tag")
    const tagsMeta = Array.from(document.querySelectorAll('meta[property="article:tag"]')).map(t => t.content.toLowerCase());
    window.__koshActivePostTags = Array.from(new Set([...extractHashtags(caption), ...tagsMeta]));
  };

  const executeExtraction = () => {
    extractPostData();
  };

  window.addEventListener('KOSH_PREPARE_DATA', () => {
    executeExtraction();
  });

  // Share Button Injection
  const injectShareButton = () => {
    // Medium has a Save (bookmark) button we can clone
    const saveButtons = document.querySelectorAll('button[aria-label="Save"], button[data-testid="saveButton"]');
    for (const saveBtn of saveButtons) {
      if (saveBtn.dataset.koshInjected) continue;

      saveBtn.dataset.koshInjected = "true";

      const koshWrapper = saveBtn.cloneNode(true);
      koshWrapper.classList.add('kosh-btn-injected');
      koshWrapper.setAttribute('aria-label', 'Save to Kosh');
      
      const svg = koshWrapper.querySelector('svg');
      if (svg) {
        svg.innerHTML = `
          <g><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></g>
        `;
      }

      koshWrapper.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        extractPostData();

        const event = new CustomEvent('KOSH_INLINE_CAPTURE', {
          detail: {
            url: window.__koshActivePostUrl || window.location.href,
            title: window.__koshActivePostTitle,
            note: window.__koshActivePostCaption,
            multimedia: window.__koshActivePostMultimedia,
            tags: window.__koshActivePostTags || [],
            domain_metadata: window.__koshActiveDomainMetadata || {},
            source: 'Medium'
          }
        });
        window.dispatchEvent(event);
      });

      saveBtn.insertAdjacentElement('afterend', koshWrapper);
    }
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
