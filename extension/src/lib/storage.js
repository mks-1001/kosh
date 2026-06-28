// src/lib/storage.js
import { generateId, detectPlatform } from './utils';

export const getLinks = async () => {
  const data = await chrome.storage.local.get('links');
  let links = data.links || [];
  
  // Data migration: convert context_snippet to snippets array
  links = links.map(link => {
    if (link.context_snippet && (!link.snippets || link.snippets.length === 0)) {
      link.snippets = [{
        text: link.context_snippet,
        added_at: link.saved_at || new Date().toISOString()
      }];
    }
    if (!link.snippets) {
      link.snippets = [];
    }
    return link;
  });
  
  return links;
};

export const saveLink = async (link) => {
  const links = await getLinks();
  
  // Try to find existing link by ID or URL
  let existingIndex = -1;
  if (link.id) {
    existingIndex = links.findIndex(l => l.id === link.id);
  }
  if (existingIndex === -1 && link.url) {
    existingIndex = links.findIndex(l => l.url === link.url);
  }

  if (existingIndex > -1) {
    // Preserve old data that shouldn't be overwritten
    const old = links[existingIndex];
    link.id = old.id;
    link.saved_at = old.saved_at;
    link.source = link.source || old.source;
    link.updated_at = new Date().toISOString();
    links[existingIndex] = { ...old, ...link };
  } else {
    // New link
    link.id = link.id || generateId();
    link.saved_at = link.saved_at || new Date().toISOString();
    link.updated_at = new Date().toISOString();
    link.source = link.source || await detectPlatform(link.url);
    links.unshift(link); 
  }
  
  await chrome.storage.local.set({ links });
  return link;
};

export const deleteLink = async (id) => {
  let links = await getLinks();
  links = links.filter(l => l.id !== id);
  await chrome.storage.local.set({ links });
};

export const exportJSON = async () => {
  const links = await getLinks();
  const blob = new Blob([JSON.stringify(links, null, 2)], {type: "application/json"});
  const url = URL.createObjectURL(blob);
  chrome.downloads.download({
    url: url,
    filename: `kosh-export-${new Date().toISOString().split('T')[0]}.json`
  });
};
