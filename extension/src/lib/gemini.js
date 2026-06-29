const MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-3.1-pro-preview',
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
  'gemini-2.5-flash'
];

export const enrichLink = async (linkData, pageText = '', imageUrls = [], onStatusUpdate = () => {}) => {
  // Use VITE_ prefix as this is a Vite built extension
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    onStatusUpdate("VITE_GEMINI_API_KEY is not set.");
    console.warn("[Kosh Gemini] VITE_GEMINI_API_KEY is not set. Skipping enrichment.");
    return null;
  }

  console.log(`[Kosh Gemini] Enriching link: ${linkData.url}`);

  const prompt = `
You are a knowledge-vault AI assistant for the 'Kosh' system. Your job is to process a saved web link, along with its available DOM text and images, and return ONLY valid JSON containing enriched metadata. Do not include markdown formatting or backticks around the JSON.

Rules:
1. "tags": An array of 3-6 highly relevant lowercase tags. If the user already provided tags, merge them intelligently.
2. "category": Choose exactly one from [article, video, tool, reference, social, research, other].
3. "summary": A comprehensive, highly descriptive summary of the content. Do not restrict length; ensure you capture the core value, key takeaways, and why this link matters. Do NOT overwrite user notes.
4. "title": Provide a clean, descriptive, rich title for the content. If it's a generic social post, summarize its core message as the title.

Existing Data:
- URL: ${linkData.url}
- Current Title: ${linkData.title}
- Existing Tags: ${(linkData.tags || []).join(', ')}
- Snippets: ${(linkData.snippets || []).map(s => s.content).join('\n...')}
- Domain Specific Meta: ${JSON.stringify(linkData.domain_metadata || {})}

Page Context (Truncated):
- Images found: ${imageUrls.join(', ')}
- Text content: ${pageText.substring(0, 5000)}
`;

  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json"
    }
  };

  for (const model of MODELS) {
    try {
      onStatusUpdate(`Fetching results using ${model}...`);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
      }

      const data = await response.json();
      const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (resultText) {
        const parsed = JSON.parse(resultText.trim());
        console.log("[Kosh Gemini] Enriched successfully with", model);
        return {
          title: parsed.title || linkData.title,
          tags: parsed.tags || linkData.tags,
          category: parsed.category || "other",
          ai_summary: parsed.summary || "",
          gemini_model: model
        };
      }
    } catch (err) {
      console.warn(`[Kosh Gemini] Enrichment failed with ${model}:`, err);
      onStatusUpdate(`Failed with ${model}, retrying...`);
    }
  }
  
  onStatusUpdate("All models failed to generate content.");
  return null;
};
