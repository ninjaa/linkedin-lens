import { getLenses } from './storage.js';
import { callOpenRouter } from './openrouter-client.js';

const SYSTEM_PROMPT = `You are a people-classifier. Given a LinkedIn post and its author info, evaluate whether this person matches each of the following lenses (goals).

For each lens, respond with: match (yes/no), confidence (0-1), and if matched, 2-4 specific talking points for reaching out to this person based on evidence from their post or profile.

Respond ONLY in JSON format:
{
  "results": [
    {
      "lensId": "...",
      "isMatch": true/false,
      "confidence": 0.0-1.0,
      "talkingPoints": ["...", "..."],
      "reasoning": "brief explanation"
    }
  ]
}`;

/**
 * Classify a post against all active lenses.
 * @param {import('../shared/types.js').ExtractedPost} post
 * @returns {Promise<import('../shared/types.js').ClassificationResult|null>}
 */
export async function classifyPost(post) {
  const lenses = await getLenses();
  const activeLenses = lenses.filter((l) => l.active);
  if (activeLenses.length === 0) return null;

  // Build the lens descriptions for the prompt
  const lensBlock = activeLenses
    .map((l, i) => `${i + 1}. [id: ${l.id}] "${l.name}" -- ${l.description}`)
    .join('\n');

  const userPrompt = `Lenses:
${lensBlock}

Post Author: ${post.authorName}, ${post.authorHeadline}
Author Location: ${post.authorLocation || 'Not available'}
Post Content: ${post.content}`;

  // Check approximate token count (rough: chars / 4)
  const totalChars = SYSTEM_PROMPT.length + userPrompt.length;
  const approxTokens = totalChars / 4;
  if (approxTokens > 6000) {
    console.warn(`[LinkedIn Lens] Prompt is ~${Math.round(approxTokens)} tokens, may be truncated`);
  }

  const responseText = await callOpenRouter(SYSTEM_PROMPT, userPrompt);

  try {
    const parsed = JSON.parse(responseText);
    if (!parsed.results || !Array.isArray(parsed.results)) {
      console.warn('[LinkedIn Lens] Unexpected response structure:', responseText);
      return null;
    }

    return {
      postId: post.postId,
      authorName: post.authorName,
      authorHeadline: post.authorHeadline,
      authorProfileUrl: post.authorProfileUrl,
      authorLocation: post.authorLocation,
      sessionId: '', // filled by queue processor
      lensResults: parsed.results.map((r) => ({
        lensId: r.lensId || '',
        lensName: activeLenses.find((l) => l.id === r.lensId)?.name || '',
        isMatch: Boolean(r.isMatch),
        confidence: Number(r.confidence) || 0,
        talkingPoints: Array.isArray(r.talkingPoints) ? r.talkingPoints : [],
        reasoning: r.reasoning || '',
      })),
      classifiedAt: Date.now(),
    };
  } catch (err) {
    console.error('[LinkedIn Lens] Failed to parse LLM response:', err, responseText);
    return null;
  }
}
