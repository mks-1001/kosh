export const initLinkedinAdapter = () => {
  const extractHashtags = (text) => {
    if (!text) return [];
    const matches = text.match(/#[\w\u0590-\u05ff]+/g) || [];
    return matches.map(tag => tag.substring(1).toLowerCase());
  };
  const getActivePost = () => {
    // If a modal/dialog is open (LinkedIn often opens posts in overlays), prioritize it!
    const visibleModal = Array.from(document.querySelectorAll('.artdeco-modal, [role="dialog"]')).find(m => {
      const r = m.getBoundingClientRect();
      return m.offsetParent !== null && r.width > 0 && r.right > 0 && r.left < window.innerWidth;
    });
    if (visibleModal) return visibleModal;

    // Find the most specific visible post container, avoiding broad wrappers like 'main'
    const posts = Array.from(document.querySelectorAll('div[data-urn], div.feed-shared-update-v2, .fie-impression-container, div[data-id], article'));
    let maxVisibleHeight = 0;
    let activePost = null;
    
    for (const post of posts) {
      // Skip obviously hidden elements (display: none)
      if (post.offsetParent === null) continue;
      
      const rect = post.getBoundingClientRect();
      
      // SPA Stale DOM Check: Ensure element is horizontally on-screen (not pushed off left/right)
      if (rect.right <= 0 || rect.left >= window.innerWidth || rect.width === 0) continue;
      
      const visibleHeight = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
      
      if (visibleHeight > maxVisibleHeight && visibleHeight > 50) {
        maxVisibleHeight = visibleHeight;
        activePost = post;
      }
    }
    
    // SPA Fallback: If we are on a dedicated post page, the feed is gone.
    // However, <main> might still contain the left/right sidebars (with the user's own profile).
    // We MUST target the center column to avoid extracting the wrong author!
    if (!activePost && (window.location.pathname.includes('/posts/') || window.location.pathname.includes('/activity/'))) {
      const centerColumn = document.querySelector('.scaffold-layout__main, .core-rail');
      if (centerColumn && centerColumn.offsetParent !== null) {
        return centerColumn;
      }
      
      const mainNode = document.querySelector('main');
      if (mainNode && mainNode.offsetParent !== null) {
        return mainNode;
      }
    }

    return activePost || document.body;
  };

  const extractPostData = (targetContainer = null) => {
    let caption = '';
    let author = '';
    let thumbnail = '';
    let url = window.location.href;

    const post = targetContainer || getActivePost();
    if (!post) return;

    // Attempt to extract from LinkedIn's JSON-LD schema first
    // Since LinkedIn is a SPA, we MUST verify the schema matches the current post URL or ID
    const jsonLdScripts = Array.from(document.querySelectorAll('script[type="application/ld+json"], script[type="application/ld+json; charset=utf-8"]'));
    for (const script of jsonLdScripts) {
      try {
        const data = JSON.parse(script.textContent);
        if (data && data['@type'] === 'SocialMediaPosting') {
          // Verify freshness: LinkedIn URLs can use 'share' IDs while JSON-LD uses 'activity' IDs.
          // However, the username and caption slug always match perfectly.
          const schemaId = (data['@id'] || '').split('?')[0];
          const currentCleanUrl = url.split('?')[0];
          
          const schemaPrefix = schemaId.split('-').slice(0, 2).join('-');
          const urlPrefix = currentCleanUrl.split('-').slice(0, 2).join('-');
          
          // Check if it's the exact same post or if we are on the dedicated post page
          if (schemaId && (schemaId === currentCleanUrl || urlPrefix === schemaPrefix || currentCleanUrl.includes(schemaId.split('-').pop()))) {
             if (data.author && data.author.name) author = data.author.name;
             if (data.articleBody) caption = data.articleBody;
             if (data.image && data.image.url) thumbnail = data.image.url;
             if (data['@id']) url = data['@id'];
             break; // Found valid and fresh schema
          }
        }
      } catch (e) {
        // Ignore parse errors
      }
    }

    if (!author) {
      // 1. Author Fallback: Highly resilient - read the alt text of the actor's profile image
      const avatarImg = post.querySelector('.update-components-actor__avatar-image, .feed-shared-actor__avatar-image, .update-components-actor img, a[data-tracking-control-name="actor_container"] img, img.EntityPhoto-circle-3, img[alt]:not([alt=""])');
      if (avatarImg && avatarImg.alt) {
        let rawName = avatarImg.alt;
        // Clean up common LinkedIn screen-reader prefixes and suffixes
        // Account for smart quotes (’) and 'open to work' variants
        rawName = rawName.replace(/^(View\s+|Picture\s+of\s+)/i, '')
                         .replace(/([\'’]s\s+(profile|graphic\s+link|photo|open\s+to\s+work).*)$/i, '')
                         .trim();
        if (rawName && !rawName.toLowerCase().includes('profile')) {
          author = rawName;
        }
      }
      
      if (!author) {
        const authorNode = post.querySelector('.update-components-actor__name, .feed-shared-actor__name, span[dir="ltr"]');
        if (authorNode) author = (authorNode.innerText || authorNode.textContent).trim().split('\n')[0];
      }
    }

    if (!url || url === window.location.href) {
      // 2. URL Fallback
      // Prefer explicit post or activity links, avoiding profile (/in/) links
      const postLinks = Array.from(post.querySelectorAll('a[href*="/posts/"], a[href*="/activity/"], a.update-components-actor__meta-link, a.feed-shared-actor__sub-description'));
      const timeLink = postLinks.find(link => link.href && !link.href.includes('/in/') && !link.href.includes('#'));
      
      if (timeLink) {
        url = timeLink.href.split('?')[0]; // Remove tracking params
      }
    }
    window.__koshActivePostUrl = url;

    if (!caption) {
      // 3. Caption Fallback using specific user-provided classes
      const descNode = post.querySelector('.feed-shared-inline-show-more-text, .feed-shared-update-v2__description, .feed-shared-inline-show-more-text--minimal-padding, .feed-shared-inline-show-more-text--3-lines, .feed-shared-inline-show-more-text--expanded');
      if (descNode) {
        caption = (descNode.innerText || descNode.textContent).trim();
      } else {
        const descMeta = document.querySelector('meta[property="og:description"]');
        if (descMeta) caption = descMeta.content;
      }
    }

    // Clean up "see more" or similar UI artifacts
    if (caption) {
       caption = caption.replace(/…see more$/i, '').trim();
    }

    if (!thumbnail) {
      // 4. Thumbnail Fallback
      const imgNode = post.querySelector('.update-components-image__image, .feed-shared-image__image, img[data-delayed-url]');
      if (imgNode) {
        thumbnail = imgNode.src || imgNode.getAttribute('data-delayed-url');
      } else {
        const videoNode = post.querySelector('video');
        if (videoNode && videoNode.poster) {
          thumbnail = videoNode.poster;
        }
      }

      if (!thumbnail) {
         const ogImage = document.querySelector('meta[property="og:image"]');
         if (ogImage) thumbnail = ogImage.content;
      }
    }

    window.__koshActivePostTitle = author ? `LinkedIn Post by ${author}` : 'LinkedIn Post';
    window.__koshActivePostCaption = caption;
    window.__koshActivePostMultimedia = thumbnail ? [{ type: 'image', url: thumbnail, alt: 'LinkedIn Post Image' }] : [];
    window.__koshActiveDomainMetadata = { author };
    window.__koshActivePostTags = extractHashtags(caption);
  };

  const executeExtraction = () => {
    extractPostData();
  };

  window.addEventListener('KOSH_PREPARE_DATA', () => {
    executeExtraction();
  });

  // Share Button Injection
  const injectShareButton = () => {
    const actionBars = document.querySelectorAll('.feed-shared-social-action-bar, .update-v2-social-activity-bar');
    
    for (const bar of actionBars) {
      if (bar.dataset.koshInjected) continue;

      // Find the Send or Share button to clone (it has standard padding and hover states)
      const shareBtn = Array.from(bar.querySelectorAll('button')).find(b => 
        (b.innerText || '').toLowerCase().includes('send') || 
        (b.getAttribute('aria-label') || '').toLowerCase().includes('send') ||
        (b.innerText || '').toLowerCase().includes('share')
      );

      if (!shareBtn) continue;

      bar.dataset.koshInjected = "true";

      const koshWrapper = shareBtn.cloneNode(true);
      koshWrapper.classList.add('kosh-btn-injected');
      koshWrapper.setAttribute('aria-label', 'Save to Kosh');
      
      // Strip all data attributes from the cloned button and its children
      // This prevents LinkedIn's SPA scripts from trying to load icons or track the button
      const allElements = [koshWrapper, ...koshWrapper.querySelectorAll('*')];
      allElements.forEach(el => {
        Array.from(el.attributes).forEach(attr => {
          if (attr.name.startsWith('data-')) {
            el.removeAttribute(attr.name);
          }
        });
      });
      
      const textSpan = koshWrapper.querySelector('.artdeco-button__text');
      if (textSpan) {
        textSpan.textContent = 'Kosh';
      }

      const svgContainer = koshWrapper.querySelector('svg');
      if (svgContainer) {
        svgContainer.innerHTML = `
          <g><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></g>
        `;
      }

      koshWrapper.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        // Find the specific post container for this button click
        const specificPost = bar.closest('div[data-urn], div.feed-shared-update-v2, .fie-impression-container, div[data-id]');
        if (specificPost) {
           extractPostData(specificPost);
        } else {
           extractPostData();
        }

        const event = new CustomEvent('KOSH_INLINE_CAPTURE', {
          detail: {
            url: window.__koshActivePostUrl || window.location.href,
            title: window.__koshActivePostTitle,
            note: window.__koshActivePostCaption,
            multimedia: window.__koshActivePostMultimedia,
            tags: window.__koshActivePostTags || [],
            domain_metadata: window.__koshActiveDomainMetadata || {},
            source: 'LinkedIn'
          }
        });
        window.dispatchEvent(event);
      });

      shareBtn.insertAdjacentElement('afterend', koshWrapper);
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
