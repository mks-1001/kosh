// src/lib/utils.js

export const DEFAULT_PLATFORMS = [
  { domain: 'youtube.com', label: 'YouTube', color: '#FF0000' },
  { domain: 'youtu.be', label: 'YouTube', color: '#FF0000' },
  { domain: 'twitter.com', label: 'Twitter', color: '#1DA1F2' },
  { domain: 'x.com', label: 'Twitter', color: '#1DA1F2' },
  { domain: 'medium.com', label: 'Medium', color: '#00AB6B' },
  { domain: 'linkedin.com', label: 'LinkedIn', color: '#0A66C2' },
  { domain: 'instagram.com', label: 'Instagram', color: '#E1306C' }
];

export const generateId = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

export const detectPlatform = async (url) => {
  if (!url) return 'web';
  try {
    const u = new URL(url);
    const hostname = u.hostname.toLowerCase();

    // Check dynamic platforms first
    if (chrome && chrome.storage) {
      const data = await chrome.storage.local.get('customPlatforms');
      const platforms = data.customPlatforms && data.customPlatforms.length > 0 
        ? data.customPlatforms 
        : DEFAULT_PLATFORMS;
        
      for (const cp of platforms) {
        if (hostname.includes(cp.domain.toLowerCase())) {
          return cp.label.toLowerCase();
        }
      }
    }

    return 'web';
  } catch(e) {
    return 'web';
  }
};

export const mergeData = (localData, remoteData) => {
  const mergedMap = new Map();
  
  remoteData.forEach(item => {
    mergedMap.set(item.id, item);
  });
  
  localData.forEach(localItem => {
    const remoteItem = mergedMap.get(localItem.id);
    if (!remoteItem) {
      mergedMap.set(localItem.id, localItem);
    } else {
      const localTime = new Date(localItem.updated_at || localItem.saved_at || 0).getTime();
      const remoteTime = new Date(remoteItem.updated_at || remoteItem.saved_at || 0).getTime();
      if (localTime >= remoteTime) {
        mergedMap.set(localItem.id, localItem);
      }
    }
  });
  
  return Array.from(mergedMap.values());
};
