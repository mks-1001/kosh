export const initYoutubeAdapter = () => {
  const extractHashtags = (text) => {
    if (!text) return [];
    const matches = text.match(/#[\w\u0590-\u05ff]+/g) || [];
    return matches.map(tag => tag.substring(1).toLowerCase());
  };

  const extractPostData = () => {
    let caption = '';
    let author = '';
    let thumbnail = '';
    let title = '';
    let url = window.location.href;

    // Only extract if on a watch or shorts page
    if (!url.includes('/watch') && !url.includes('/shorts/')) return;

    // 1. Author (Channel Name)
    const channelNode = document.querySelector('#channel-name a, ytd-channel-name a');
    if (channelNode) {
      author = channelNode.textContent.trim();
    } else {
      const authorMeta = document.querySelector('link[itemprop="name"]');
      if (authorMeta) author = authorMeta.getAttribute('content');
    }

    // 2. Title
    const titleNode = document.querySelector('h1.title yt-formatted-string, h1.ytd-video-primary-info-renderer');
    if (titleNode) {
      title = titleNode.textContent.trim();
    } else {
      const titleMeta = document.querySelector('meta[name="title"]');
      if (titleMeta) title = titleMeta.content;
    }

    // 3. Caption / Description
    const descNode = document.querySelector('#description-inline-expander yt-attributed-string, #description-inner');
    if (descNode) {
      caption = (descNode.innerText || descNode.textContent).trim();
    } else {
      const descMeta = document.querySelector('meta[name="description"]');
      if (descMeta) caption = descMeta.content;
    }

    // 4. Thumbnail
    let videoId = '';
    if (url.includes('v=')) {
      videoId = new URLSearchParams(window.location.search).get('v');
    } else if (url.includes('/shorts/')) {
      videoId = url.split('/shorts/')[1]?.split('?')[0];
    }

    if (videoId) {
      thumbnail = `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
    } else {
      const thumbMeta = document.querySelector('link[itemprop="thumbnailUrl"], meta[property="og:image"]');
      if (thumbMeta) {
        thumbnail = thumbMeta.getAttribute('href') || thumbMeta.content;
      }
    }

    window.__koshActivePostUrl = url;
    window.__koshActivePostTitle = title || (author ? `YouTube Video by ${author}` : 'YouTube Video');
    window.__koshActivePostCaption = caption;
    window.__koshActivePostThumbnail = thumbnail;
    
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
    if (!window.location.pathname.includes('/watch') && !window.location.pathname.includes('/shorts/')) return;
    
    // Find YouTube action buttons (e.g., Share button)
    const actionButtons = document.querySelectorAll('button[aria-label*="Share"], yt-button-view-model button');
    
    let shareBtnNode = null;
    for (const btn of actionButtons) {
      if ((btn.getAttribute('aria-label') || '').toLowerCase().includes('share') || 
          (btn.innerText || '').toLowerCase().includes('share')) {
        shareBtnNode = btn;
        break;
      }
    }

    if (!shareBtnNode) return;

    // Usually buttons are wrapped in a container that we should clone to preserve styles
    let itemWrapper = shareBtnNode.closest('ytd-button-renderer, yt-button-view-model') || shareBtnNode;
    
    if (itemWrapper.dataset.koshInjected) return;
    itemWrapper.dataset.koshInjected = "true";

    const koshWrapper = itemWrapper.cloneNode(true);
    koshWrapper.classList.add('kosh-btn-injected');
    
    // Replace icon and text
    const textNode = koshWrapper.querySelector('yt-formatted-string, .yt-core-attributed-string');
    if (textNode) {
      textNode.textContent = 'Kosh';
    } else {
       koshWrapper.setAttribute('aria-label', 'Save to Kosh');
       koshWrapper.setAttribute('title', 'Save to Kosh');
    }

    const svgContainer = koshWrapper.querySelector('yt-icon, svg');
    if (svgContainer) {
      svgContainer.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
        </svg>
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
          thumbnail: window.__koshActivePostThumbnail,
          tags: window.__koshActivePostTags || [],
          source: 'YouTube'
        }
      });
      window.dispatchEvent(event);
    });

    itemWrapper.insertAdjacentElement('afterend', koshWrapper);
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
