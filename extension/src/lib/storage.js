import { generateId, detectPlatform } from './utils';
import { createBaseLink, mergeLinkData } from './schema';

const API_URL = 'http://localhost:8000';

export const getLinks = async () => {
  try {
    const res = await fetch(`${API_URL}/links`);
    if (!res.ok) throw new Error("Failed to fetch from backend");
    const links = await res.json();
    return links;
  } catch (err) {
    console.error("Backend fetch error:", err);
    return [];
  }
};

export const saveLink = async (linkData) => {
  try {
    const platform = (await detectPlatform(linkData.url)).toLowerCase();
    const status = (platform === 'youtube' || platform === 'instagram') ? 'unprocessed' : 'done';
    
    // Prepare the payload
    const payload = {
      url: linkData.url,
      title: linkData.title || linkData.url,
      platform: platform,
      data: {
        ...linkData,
        id: undefined,
        url: undefined,
        title: undefined,
        source: undefined,
        status: undefined
      },
      status: status
    };
    
    let res;
    if (linkData.id) {
       res = await fetch(`${API_URL}/links/${linkData.id}`, {
         method: 'PUT',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify(payload)
       });
    } else {
       res = await fetch(`${API_URL}/links`, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify(payload)
       });
    }
    
    if (!res.ok) throw new Error("Failed to save to backend");
    return await res.json();
  } catch (err) {
    console.error("Backend save error:", err);
    throw err;
  }
};

export const deleteLink = async (id) => {
  try {
     const res = await fetch(`${API_URL}/links/${id}`, { method: 'DELETE' });
     if (!res.ok) throw new Error("Failed to delete from backend");
  } catch (err) {
     console.error("Backend delete error:", err);
  }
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
