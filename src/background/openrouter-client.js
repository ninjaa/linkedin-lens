import { OPENROUTER_API_URL } from '../shared/constants.js';
import { getApiKey, getModelId } from './storage.js';

/**
 * Call OpenRouter chat completion API.
 * @param {string} systemPrompt
 * @param {string} userPrompt
 * @returns {Promise<string>} The assistant's response content
 */
export async function callOpenRouter(systemPrompt, userPrompt) {
  const apiKey = await getApiKey();
  if (!apiKey) throw new Error('No API key configured');

  const modelId = await getModelId();

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': chrome.runtime.getURL('/'),
      'X-Title': 'LinkedIn Lens',
    },
    body: JSON.stringify({
      model: modelId,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    if (response.status === 429) {
      throw new Error(`RATE_LIMIT: ${errorBody}`);
    }
    throw new Error(`OpenRouter API error ${response.status}: ${errorBody}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}
