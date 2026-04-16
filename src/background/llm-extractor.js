import { callOpenRouter } from './openrouter-client.js';
import { getLenses } from './storage.js';

const EXTRACT_SYSTEM_PROMPT = `You are a LinkedIn feed parser. Given raw HTML from a LinkedIn post, extract the post information and classify the author against the provided lenses (goals).

Extract these fields from the HTML:
- authorName: the person who wrote or shared this post
- authorHeadline: their professional headline/title/description
- authorProfileUrl: their LinkedIn profile URL (look for href containing "/in/")
- authorLocation: their geographic location if visible
- content: the main text content of their post (not comments, not UI chrome)

Then evaluate whether this person matches each lens.

Respond ONLY in JSON:
{
  "extracted": {
    "authorName": "string or empty",
    "authorHeadline": "string or empty",
    "authorProfileUrl": "string or empty",
    "authorLocation": "string or empty",
    "content": "string or empty"
  },
  "lensResults": [
    {
      "lensId": "...",
      "isMatch": true/false,
      "confidence": 0.0-1.0,
      "talkingPoints": ["...", "..."],
      "reasoning": "brief explanation"
    }
  ]
}

If the HTML does not contain a recognizable LinkedIn post (e.g., it's an ad, a suggestion, or empty), respond with:
{"extracted": null, "lensResults": []}`;

/**
 * Use the LLM to extract post data from raw HTML AND classify against lenses.
 * Single API call does both extraction and classification.
 *
 * @param {string} html - Sanitized HTML chunk from a LinkedIn post region
 * @returns {Promise<{ post: import('../shared/types.js').ExtractedPost, lensResults: any[] } | null>}
 */
export async function extractAndClassify(html) {
  const lenses = await getLenses();
  const activeLenses = lenses.filter((l) => l.active);

  const lensBlock = activeLenses.length > 0
    ? activeLenses.map((l, i) => `${i + 1}. [id: ${l.id}] "${l.name}" -- ${l.description}`).join('\n')
    : '(No active lenses — extract post data only)';

  const userPrompt = `Lenses:\n${lensBlock}\n\nLinkedIn Post HTML:\n${html}`;

  const responseText = await callOpenRouter(EXTRACT_SYSTEM_PROMPT, userPrompt);

  try {
    const parsed = JSON.parse(responseText);

    if (!parsed.extracted) return null; // Not a real post

    const { extracted } = parsed;
    if (!extracted.authorName || !extracted.content || extracted.content.length < 10) {
      return null;
    }

    const postId = 'post_' + Math.abs(hashCode(
      (extracted.authorProfileUrl || extracted.authorName) + extracted.content.substring(0, 200)
    )).toString(36);

    const post = {
      postId,
      authorName: extracted.authorName,
      authorHeadline: extracted.authorHeadline || '',
      authorProfileUrl: extracted.authorProfileUrl || '',
      authorLocation: extracted.authorLocation || '',
      content: extracted.content.substring(0, 2000),
      extractedAt: Date.now(),
    };

    const lensResults = (parsed.lensResults || []).map((r) => ({
      lensId: r.lensId || '',
      lensName: activeLenses.find((l) => l.id === r.lensId)?.name || '',
      isMatch: Boolean(r.isMatch),
      confidence: Number(r.confidence) || 0,
      talkingPoints: Array.isArray(r.talkingPoints) ? r.talkingPoints : [],
      reasoning: r.reasoning || '',
    }));

    return { post, lensResults };
  } catch (err) {
    console.error('[LinkedIn Lens] Failed to parse LLM extraction response:', err, responseText);
    return null;
  }
}

/** @param {string} str */
function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
