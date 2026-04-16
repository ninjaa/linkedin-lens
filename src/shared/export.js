/**
 * Export persons data to JSON and trigger download.
 * @param {Object.<string, import('./types.js').Person>} persons
 */
export function exportToJSON(persons) {
  const data = Object.values(persons).filter(
    (p) => Object.keys(p.lensAggregates).length > 0
  );
  const json = JSON.stringify(data, null, 2);
  downloadFile(json, 'linkedin-lens-export.json', 'application/json');
}

/**
 * Export persons data to CSV and trigger download.
 * @param {Object.<string, import('./types.js').Person>} persons
 */
export function exportToCSV(persons) {
  const headers = [
    'Author Name',
    'Headline',
    'Location',
    'Profile URL',
    'Lens',
    'Highest Confidence',
    'Average Confidence',
    'Sighting Count',
    'Talking Points',
    'First Seen',
    'Last Seen',
  ];

  const rows = [];
  for (const person of Object.values(persons)) {
    for (const [, agg] of Object.entries(person.lensAggregates)) {
      rows.push([
        person.authorName,
        person.authorHeadline,
        person.authorLocation,
        person.authorProfileUrl,
        agg.lensName,
        agg.highestConfidence.toFixed(2),
        agg.averageConfidence.toFixed(2),
        agg.sightingCount.toString(),
        agg.allTalkingPoints.join(' | '),
        new Date(person.firstSeenAt).toISOString(),
        new Date(person.lastSeenAt).toISOString(),
      ]);
    }
  }

  const csv = [
    headers.join(','),
    ...rows.map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ),
  ].join('\n');

  downloadFile(csv, 'linkedin-lens-export.csv', 'text/csv');
}

/**
 * Trigger a file download in the browser.
 * @param {string} content
 * @param {string} filename
 * @param {string} mimeType
 */
function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
