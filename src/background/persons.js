import { STORAGE_KEYS } from '../shared/constants.js';

/**
 * Upsert a person record from a classification result.
 * Aggregates lens results across sessions by authorProfileUrl.
 * @param {import('../shared/types.js').ClassificationResult} result
 */
export async function upsertPerson(result) {
  const data = await chrome.storage.local.get(STORAGE_KEYS.PERSONS);
  const persons = data[STORAGE_KEYS.PERSONS] || {};

  const key = result.authorProfileUrl;
  let person = persons[key];

  if (!person) {
    person = {
      authorProfileUrl: result.authorProfileUrl,
      authorName: result.authorName,
      authorHeadline: result.authorHeadline,
      authorLocation: result.authorLocation,
      lensAggregates: {},
      sessionIds: [],
      firstSeenAt: result.classifiedAt,
      lastSeenAt: result.classifiedAt,
    };
  }

  // Update to latest known info
  person.authorName = result.authorName;
  person.authorHeadline = result.authorHeadline;
  if (result.authorLocation) {
    person.authorLocation = result.authorLocation;
  }
  person.lastSeenAt = result.classifiedAt;

  if (!person.sessionIds.includes(result.sessionId)) {
    person.sessionIds.push(result.sessionId);
  }

  // Merge lens results
  for (const lr of result.lensResults) {
    if (!lr.isMatch) continue;

    let agg = person.lensAggregates[lr.lensId];
    if (!agg) {
      agg = {
        lensId: lr.lensId,
        lensName: lr.lensName,
        highestConfidence: 0,
        averageConfidence: 0,
        allTalkingPoints: [],
        bestReasoning: '',
        sightingCount: 0,
      };
    }

    agg.sightingCount++;
    // Update confidence
    if (lr.confidence > agg.highestConfidence) {
      agg.highestConfidence = lr.confidence;
      agg.bestReasoning = lr.reasoning;
    }
    // Running average
    agg.averageConfidence =
      (agg.averageConfidence * (agg.sightingCount - 1) + lr.confidence) / agg.sightingCount;

    // Merge talking points (deduplicate)
    for (const tp of lr.talkingPoints) {
      if (!agg.allTalkingPoints.includes(tp)) {
        agg.allTalkingPoints.push(tp);
      }
    }

    person.lensAggregates[lr.lensId] = agg;
  }

  persons[key] = person;
  await chrome.storage.local.set({ [STORAGE_KEYS.PERSONS]: persons });
}

/**
 * Get all persons, optionally filtered by lens.
 * @param {string} [lensId] - Filter by lens ID
 * @returns {Promise<import('../shared/types.js').Person[]>}
 */
export async function getPersons(lensId) {
  const data = await chrome.storage.local.get(STORAGE_KEYS.PERSONS);
  const persons = data[STORAGE_KEYS.PERSONS] || {};
  let list = Object.values(persons);

  if (lensId) {
    list = list.filter((p) => p.lensAggregates[lensId]);
  }

  // Sort by highest confidence descending
  list.sort((a, b) => {
    const confA = lensId
      ? (a.lensAggregates[lensId]?.highestConfidence || 0)
      : Math.max(...Object.values(a.lensAggregates).map((la) => la.highestConfidence), 0);
    const confB = lensId
      ? (b.lensAggregates[lensId]?.highestConfidence || 0)
      : Math.max(...Object.values(b.lensAggregates).map((la) => la.highestConfidence), 0);
    return confB - confA;
  });

  return list;
}
