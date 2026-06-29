import { generateId, detectPlatform } from './utils';
import { createBaseLink, mergeLinkData } from './schema';
import { enrichLink } from './gemini';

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

export const saveLink = async (linkData) => {
  const links = await getLinks();
  
  // Find existing
  let existingIndex = -1;
  if (linkData.id) {
    existingIndex = links.findIndex(l => l.id === linkData.id);
  } else if (linkData.url) {
    existingIndex = links.findIndex(l => l.url === linkData.url);
  }

  let finalLink;
  if (existingIndex > -1) {
    finalLink = mergeLinkData(links[existingIndex], linkData);
  } else {
    // Create new using base schema
    const base = await createBaseLink(linkData.url, linkData.title, "", linkData.note);
    finalLink = mergeLinkData(base, linkData);
  }

  // Gemini Enrichment is now on-demand via the UI.
  // We no longer automatically trigger it during saveLink.

  if (existingIndex > -1) {
    links[existingIndex] = finalLink;
  } else {
    links.unshift(finalLink); 
  }
  
  await chrome.storage.local.set({ links });
  return finalLink;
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
  const a = document.createElement('a');
  a.href = url;
  a.download = `kosh-export-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
