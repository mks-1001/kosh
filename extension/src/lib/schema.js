import { generateId, detectPlatform } from './utils';

/**
 * Base Schema for Kosh Links
 */
export const createBaseLink = async (url, title, snippet = "", note = "") => {
  const source = await detectPlatform(url);
  const now = new Date().toISOString();
  
  return {
    id: generateId(),
    url: url || "",
    title: title || "",
    note: note || "",
    snippets: snippet ? [{ type: 'text', content: snippet, added_at: now }] : [],
    multimedia: [], // Array of { type: 'image'|'audio'|'video', url: string, alt: string }
    source: source,
    saved_at: now,
    updated_at: now,
    
    // Gemini Enriched Fields
    tags: [],
    category: "",
    summary: "",
    ai_summary: "",
    gemini_model: "",
    
    // Domain Specific Metadata (extended by adapters)
    domain_metadata: {}
  };
};

/**
 * Validates and merges an existing link with new scraped data, preserving user notes, tags, and AI enriched fields unless explicitly overridden.
 */
export const mergeLinkData = (existingLink, newScrapedData) => {
  if (!existingLink) return newScrapedData;
  
  const now = new Date().toISOString();
  
  // Merge snippets (prevent exact duplicates)
  let mergedSnippets = [...(existingLink.snippets || [])];
  if (newScrapedData.snippets && newScrapedData.snippets.length > 0) {
    newScrapedData.snippets.forEach(newSnippet => {
      if (!mergedSnippets.find(s => s.content === newSnippet.content)) {
        mergedSnippets.push(newSnippet);
      }
    });
  }

  // Merge multimedia
  let mergedMultimedia = [...(existingLink.multimedia || [])];
  if (newScrapedData.multimedia && newScrapedData.multimedia.length > 0) {
    newScrapedData.multimedia.forEach(newMedia => {
      if (!mergedMultimedia.find(m => m.url === newMedia.url)) {
        mergedMultimedia.push(newMedia);
      }
    });
  }
  
  return {
    ...existingLink,
    ...newScrapedData,
    id: existingLink.id, // Immutable
    saved_at: existingLink.saved_at, // Immutable
    updated_at: now,
    snippets: mergedSnippets,
    multimedia: mergedMultimedia,
    note: newScrapedData.note !== undefined ? newScrapedData.note : existingLink.note,
    tags: newScrapedData.tags !== undefined ? newScrapedData.tags : existingLink.tags,
    category: newScrapedData.category !== undefined ? newScrapedData.category : existingLink.category,
    summary: newScrapedData.summary !== undefined ? newScrapedData.summary : existingLink.summary,
    ai_summary: newScrapedData.ai_summary !== undefined ? newScrapedData.ai_summary : existingLink.ai_summary,
    domain_metadata: {
      ...(existingLink.domain_metadata || {}),
      ...(newScrapedData.domain_metadata || {})
    }
  };
};
