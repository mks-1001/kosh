// ArXiv Platform Adapter for Kosh

export const initArxivAdapter = () => {
  console.log("Kosh: Initializing ArXiv Adapter");

  window.__koshActivePostUrl = '';
  window.__koshActivePostTitle = 'ArXiv Paper';
  window.__koshActivePostCaption = '';
  window.__koshActivePostMultimedia = [];
  window.__koshActivePostTags = ['research', 'arxiv'];
  window.__koshActiveDomainMetadata = {};

  const extractPostData = () => {
    const url = window.location.href.split('?')[0];
    
    // Check if we are on an abstract page
    if (!url.includes('/abs/')) return;
    
    window.__koshActivePostUrl = url;
    
    const titleNode = document.querySelector('h1.title');
    let title = '';
    if (titleNode) {
      title = (titleNode.innerText || titleNode.textContent).replace(/^Title:\s*/i, '').trim();
      window.__koshActivePostTitle = title;
    }
    
    const authorsNode = document.querySelector('.authors');
    let authors = [];
    if (authorsNode) {
      const authorLinks = Array.from(authorsNode.querySelectorAll('a'));
      authors = authorLinks.map(a => a.textContent.trim());
    }

    const abstractNode = document.querySelector('blockquote.abstract');
    let abstract = '';
    if (abstractNode) {
      abstract = (abstractNode.innerText || abstractNode.textContent).replace(/^Abstract:\s*/i, '').trim();
      window.__koshActivePostCaption = abstract;
    }

    const pdfLinkNode = document.querySelector('.extra-services .full-text ul li a[href*="/pdf/"]');
    let pdfUrl = '';
    if (pdfLinkNode) {
      pdfUrl = pdfLinkNode.href;
    }

    window.__koshActiveDomainMetadata = {
      authors: authors,
      pdf_url: pdfUrl,
      type: 'research_paper'
    };
    
    console.log('[Kosh ArXiv] Extraction Complete:', {
      title: window.__koshActivePostTitle,
      abstractPreview: window.__koshActivePostCaption.substring(0, 50) + '...',
      domain_metadata: window.__koshActiveDomainMetadata
    });
  };

  const executeExtraction = () => {
    extractPostData();
  };

  window.addEventListener('KOSH_PREPARE_DATA', () => {
    executeExtraction();
  });

  // Share Button Injection
  const injectShareButton = () => {
    if (!window.location.href.includes('/abs/')) return;
    
    const extraServices = document.querySelector('.extra-services');
    if (!extraServices || extraServices.dataset.koshInjected) return;
    
    extraServices.dataset.koshInjected = "true";
    
    const koshSection = document.createElement('div');
    koshSection.className = 'kosh-arxiv-action';
    koshSection.style.marginTop = '15px';
    koshSection.style.padding = '10px';
    koshSection.style.backgroundColor = '#f1f5f9';
    koshSection.style.borderRadius = '6px';
    koshSection.style.border = '1px solid #e2e8f0';
    
    const koshBtn = document.createElement('button');
    koshBtn.innerText = 'Save to Kosh';
    koshBtn.style.background = '#8b5cf6';
    koshBtn.style.color = 'white';
    koshBtn.style.border = 'none';
    koshBtn.style.padding = '6px 12px';
    koshBtn.style.borderRadius = '4px';
    koshBtn.style.cursor = 'pointer';
    koshBtn.style.fontWeight = 'bold';
    
    koshBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      extractPostData();
      
      const event = new CustomEvent('KOSH_INLINE_CAPTURE', {
        detail: {
          url: window.__koshActivePostUrl || window.location.href,
          title: window.__koshActivePostTitle,
          note: window.__koshActivePostCaption,
          multimedia: window.__koshActivePostMultimedia,
          tags: window.__koshActivePostTags,
          domain_metadata: window.__koshActiveDomainMetadata,
          source: 'ArXiv'
        }
      });
      window.dispatchEvent(event);
    });
    
    koshSection.appendChild(koshBtn);
    
    // Inject at the top of extra services
    extraServices.insertBefore(koshSection, extraServices.firstChild);
  };
  
  // ArXiv is mostly server-rendered, so we can just inject immediately
  setTimeout(injectShareButton, 500);
};
