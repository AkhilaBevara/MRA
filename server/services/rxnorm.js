const { fetchWithRetry, getCachedOrFetch } = require('./httpClient');

const RXNORM_BASE = 'https://rxnav.nlm.nih.gov/REST';

async function autocompleteDrugs(query, userId = null) {
  const clean = query.trim();
  if (!clean) return [];

  const { data } = await getCachedOrFetch({
    key: `rxnorm:approx:${clean.toLowerCase()}`,
    source: 'rxnorm',
    ttlHours: 72,
    userId,
    action: 'drug_autocomplete',
    fetcher: async () => {
      const res = await fetchWithRetry(`${RXNORM_BASE}/approximateTerm.json`, {
        params: { term: clean, maxEntries: 12 },
      });
      const candidates = res?.approximateGroup?.candidate || [];
      const seen = new Set();
      const results = [];
      for (const c of candidates) {
        if (c.name && !seen.has(c.name.toLowerCase())) {
          seen.add(c.name.toLowerCase());
          results.push({ rxcui: c.rxcui, name: c.name, score: c.score });
        }
      }
      return results.slice(0, 10);
    },
  });

  return data;
}

module.exports = { autocompleteDrugs };
