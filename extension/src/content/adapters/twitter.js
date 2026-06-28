export const initTwitterAdapter = () => {
  const extractHashtags = (text) => {
    if (!text) return [];
    const matches = text.match(/#[\w\u0590-\u05ff]+/g) || [];
    return matches.map(tag => tag.substring(1).toLowerCase());
  };

  const getActiveTweet = () => {
    const path = window.location.pathname;
    const isStatusPage = path.includes('/status/');
    
    // If we are on a dedicated status page, the main tweet is usually the first article or one with large text
    if (isStatusPage) {
      // Find the tweet that matches the URL status ID
      const statusId = path.split('/status/')[1]?.split('/')[0];
      if (statusId) {
        const links = Array.from(document.querySelectorAll(`a[href*="/status/${statusId}"]`));
        const mainArticle = links[0]?.closest('article');
        if (mainArticle) return mainArticle;
      }
    }

    // Fallback: Find the most visible tweet in viewport
    const tweets = Array.from(document.querySelectorAll('article[data-testid="tweet"]'));
    let maxVisibleHeight = 0;
    let activeTweet = null;
    
    for (const tweet of tweets) {
      const rect = tweet.getBoundingClientRect();
      const visibleHeight = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
      if (visibleHeight > maxVisibleHeight) {
        maxVisibleHeight = visibleHeight;
        activeTweet = tweet;
      }
    }
    return activeTweet || document.querySelector('article');
  };

  const extractPostData = () => {
    let caption = '';
    let author = '';
    let thumbnail = '';
    let url = window.location.href;

    const tweet = getActiveTweet();
    if (!tweet) return;

    // 1. URL
    const timeLink = tweet.querySelector('a > time');
    if (timeLink && timeLink.parentElement.href) {
      url = timeLink.parentElement.href;
    }
    window.__koshActivePostUrl = url;

    // 2. Author
    const authorElement = tweet.querySelector('[data-testid="User-Name"]');
    if (authorElement) {
      const parts = authorElement.innerText.split('\n');
      if (parts.length > 1 && parts[1].startsWith('@')) {
        author = parts[1].substring(1); // Remove @
      } else {
        author = parts[0];
      }
    }

    // 3. Caption
    const textElement = tweet.querySelector('[data-testid="tweetText"]');
    if (textElement) {
      caption = textElement.innerText || textElement.textContent;
    }

    // 4. Thumbnail
    const imgElement = tweet.querySelector('img[alt="Image"]');
    if (imgElement) {
      thumbnail = imgElement.src;
    } else {
      const videoElement = tweet.querySelector('video');
      if (videoElement && videoElement.poster) {
        thumbnail = videoElement.poster;
      }
    }

    window.__koshActivePostTitle = author ? `X Post by @${author}` : 'X Post';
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
    if (!window.location.pathname.includes('/status/')) return;
    
    const tweets = document.querySelectorAll('article[data-testid="tweet"]');
    for (const tweet of tweets) {
      if (tweet.dataset.koshInjected) continue;

      const actionBar = tweet.querySelector('div[role="group"]');
      if (!actionBar) continue;

      const shareBtnNode = actionBar.querySelector('[aria-label*="Share"], [data-testid="share"]');
      if (!shareBtnNode) continue;

      tweet.dataset.koshInjected = "true";

      const koshWrapper = shareBtnNode.cloneNode(true);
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
        
        // Ensure active post is updated before capturing
        extractPostData();

        const event = new CustomEvent('KOSH_INLINE_CAPTURE', {
          detail: {
            url: window.__koshActivePostUrl || window.location.href,
            title: window.__koshActivePostTitle,
            note: window.__koshActivePostCaption,
            thumbnail: window.__koshActivePostThumbnail,
            tags: window.__koshActivePostTags || [],
            source: 'Twitter'
          }
        });
        window.dispatchEvent(event);
      });

      shareBtnNode.insertAdjacentElement('afterend', koshWrapper);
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
