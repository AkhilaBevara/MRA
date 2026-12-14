const { XMLParser } = require('fast-xml-parser');
const { fetchWithRetry, getCachedOrFetch } = require('./httpClient');

const MEDLINE_WS = 'https://wsearch.nlm.nih.gov/ws/query';
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });

function stripHtml(str = '') {
  return String(str).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function searchDiseases(query, userId = null) {
  const clean = query.trim();
  const key = `medlineplus:${clean.toLowerCase()}`;

  const { data } = await getCachedOrFetch({
    key,
    source: 'medlineplus',
    ttlHours: 24,
    userId,
    action: 'disease_search',
    fetcher: async () => {
      const xml = await fetchWithRetry(MEDLINE_WS, {
        params: { db: 'healthTopics', term: clean, retmax: 8 },
        responseType: 'text',
      });

      const parsed = parser.parse(xml);
      let docs = parsed?.nlmSearchResult?.list?.document || [];
      if (!Array.isArray(docs)) docs = [docs];

      return docs.map((doc) => {
        let contents = doc.content || [];
        if (!Array.isArray(contents)) contents = [contents];

        const getField = (name) => {
          const found = contents.find((c) => c['@_name'] === name);
          return found ? stripHtml(found['#text'] || '') : '';
        };

        return {
          title: getField('title') || 'Health Topic',
          url: doc['@_url'] || '',
          summary: getField('FullSummary') || getField('snippet') || 'No summary available.',
          altNames: getField('altTitle'),
        };
      });
    },
  });

  return data;
}

module.exports = { searchDiseases };
