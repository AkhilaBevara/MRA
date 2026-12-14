const { XMLParser } = require('fast-xml-parser');
const { fetchWithRetry, getCachedOrFetch } = require('./httpClient');

const NCBI_BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });

function buildPubMedTerm({ query, articleType, dateFrom, dateTo }) {
  const parts = [query.trim()];
  if (articleType && articleType !== 'all') {
    const typeMap = {
      rct: '"Randomized Controlled Trial"[Publication Type]',
      review: '"Review"[Publication Type]',
      'meta-analysis': '"Meta-Analysis"[Publication Type]',
    };
    if (typeMap[articleType]) parts.push(typeMap[articleType]);
  }
  if (dateFrom || dateTo) {
    const from = dateFrom ? dateFrom.replace(/-/g, '/') : '1900/01/01';
    const to = dateTo ? dateTo.replace(/-/g, '/') : '3000/12/31';
    parts.push(`("${from}"[Date - Publication] : "${to}"[Date - Publication])`);
  }
  return parts.join(' AND ');
}

function extractText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(extractText).join(' ');
  if (typeof node === 'object') return node['#text'] || Object.values(node).map(extractText).join(' ');
  return String(node);
}

async function searchPubMed({ query, articleType = 'all', dateFrom, dateTo, sort = 'relevance', page = 1, limit = 10 }, userId = null) {
  const term = buildPubMedTerm({ query, articleType, dateFrom, dateTo });
  const retstart = (page - 1) * limit;
  const cacheKey = `pubmed:${term}:${sort}:${retstart}:${limit}`;

  const { data } = await getCachedOrFetch({
    key: cacheKey,
    source: 'pubmed',
    ttlHours: 12,
    userId,
    action: 'paper_search',
    fetcher: async () => {
      const apiKeyParam = process.env.NCBI_API_KEY ? { api_key: process.env.NCBI_API_KEY } : {};
      const esearch = await fetchWithRetry(`${NCBI_BASE}/esearch.fcgi`, {
        params: {
          ...apiKeyParam,
          db: 'pubmed',
          term,
          retstart,
          retmax: limit,
          sort: sort === 'date' ? 'pub_date' : 'relevance',
          retmode: 'json',
        },
      });

      const idList = esearch?.esearchresult?.idlist || [];
      const total = parseInt(esearch?.esearchresult?.count || '0', 10);
      if (idList.length === 0) return { total: 0, papers: [] };

      const xmlData = await fetchWithRetry(`${NCBI_BASE}/efetch.fcgi`, {
        params: {
          ...apiKeyParam,
          db: 'pubmed',
          id: idList.join(','),
          retmode: 'xml',
        },
        responseType: 'text',
      });

      const parsed = parser.parse(xmlData);
      let articles = parsed?.PubmedArticleSet?.PubmedArticle || [];
      if (!Array.isArray(articles)) articles = [articles];

      const papers = articles.map((art) => {
        const medline = art.MedlineCitation || {};
        const article = medline.Article || {};
        const pmid = extractText(medline.PMID);
        const title = extractText(article.ArticleTitle);
        const journal = article.Journal?.Title || article.Journal?.ISOAbbreviation || '';
        const pubDateObj = article.Journal?.JournalIssue?.PubDate || {};
        const year = pubDateObj.Year || pubDateObj.MedlineDate || '';

        let authorList = article.AuthorList?.Author || [];
        if (!Array.isArray(authorList)) authorList = [authorList];
        const authors = authorList
          .map((a) => [a.LastName, a.ForeName || a.Initials].filter(Boolean).join(' '))
          .filter(Boolean);

        const abstractRaw = article.Abstract?.AbstractText;
        const abstract = extractText(abstractRaw) || 'No abstract available.';

        let articleIds = art.PubmedData?.ArticleIdList?.ArticleId || [];
        if (!Array.isArray(articleIds)) articleIds = [articleIds];
        const doiObj = articleIds.find((id) => id?.['@_IdType'] === 'doi');
        const doi = doiObj ? extractText(doiObj) : '';

        return {
          pmid,
          title,
          authors,
          journal,
          year: String(year).slice(0, 4),
          abstract,
          doi,
          url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        };
      });

      return { total, papers };
    },
  });

  return data;
}

module.exports = { searchPubMed };
