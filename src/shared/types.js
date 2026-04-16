/**
 * @typedef {Object} Lens
 * @property {string} id - UUID
 * @property {string} name - e.g. "Jamie's Congressional Campaign"
 * @property {string} description - Free-text goal description
 * @property {boolean} active
 * @property {number} createdAt - Timestamp
 */

/**
 * @typedef {Object} ExtractedPost
 * @property {string} postId - Dedup key: hash of authorProfileUrl + content
 * @property {string} authorName
 * @property {string} authorHeadline - e.g. "VP of Engineering at Acme Corp"
 * @property {string} authorProfileUrl - e.g. "https://linkedin.com/in/janesmith"
 * @property {string} authorLocation - Location text from below headline (may be empty)
 * @property {string} content - Post text content
 * @property {number} extractedAt - Timestamp
 */

/**
 * @typedef {Object} LensResult
 * @property {string} lensId
 * @property {string} lensName
 * @property {boolean} isMatch
 * @property {number} confidence - 0-1
 * @property {string[]} talkingPoints - 2-4 bullet points
 * @property {string} reasoning - Brief explanation
 */

/**
 * @typedef {Object} ClassificationResult
 * @property {string} postId
 * @property {string} authorName
 * @property {string} authorHeadline
 * @property {string} authorProfileUrl
 * @property {string} authorLocation
 * @property {string} sessionId
 * @property {LensResult[]} lensResults
 * @property {number} classifiedAt - Timestamp
 */

/**
 * @typedef {Object} PersonLensAggregate
 * @property {string} lensId
 * @property {string} lensName
 * @property {number} highestConfidence - Max confidence across all sightings
 * @property {number} averageConfidence - Mean confidence across all sightings
 * @property {string[]} allTalkingPoints - Merged, deduplicated talking points
 * @property {string} bestReasoning - Reasoning from highest-confidence sighting
 * @property {number} sightingCount - How many times seen for this lens
 */

/**
 * @typedef {Object} Person
 * @property {string} authorProfileUrl - Primary key for person aggregation
 * @property {string} authorName - Latest known name
 * @property {string} authorHeadline - Latest known headline
 * @property {string} authorLocation - Latest known location
 * @property {Object.<string, PersonLensAggregate>} lensAggregates - Keyed by lensId
 * @property {string[]} sessionIds - All sessions where this person appeared
 * @property {number} firstSeenAt - Timestamp
 * @property {number} lastSeenAt - Timestamp
 */

/**
 * @typedef {Object} Session
 * @property {string} id - UUID
 * @property {number} startedAt - Timestamp
 * @property {number|null} endedAt - Timestamp or null if active
 * @property {number} postsProcessed
 * @property {number} matchesFound
 * @property {string} status - "active" | "completed" | "stopped"
 */

/**
 * @typedef {Object} QueueItem
 * @property {ExtractedPost} post
 * @property {number} retries - Number of retry attempts
 * @property {string} status - "pending" | "in-flight" | "dead-letter"
 * @property {number} addedAt - Timestamp
 */

export {};
