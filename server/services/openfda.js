const { fetchWithRetry, getCachedOrFetch } = require('./httpClient');

const OPENFDA_BASE = 'https://api.fda.gov/drug/label.json';

function firstText(arr, fallback = '') {
  if (!Array.isArray(arr) || arr.length === 0) return fallback;
  return arr.join('\n\n');
}

function normalizeLabel(label) {
  const openfda = label.openfda || {};
  return {
    id: label.id,
    brandNames: openfda.brand_name || [],
    genericNames: openfda.generic_name || [],
    manufacturer: (openfda.manufacturer_name && openfda.manufacturer_name[0]) || 'Not specified',
    route: openfda.route || [],
    substanceName: openfda.substance_name || [],
    pharmClass: openfda.pharm_class_epc || [],
    indicationsAndUsage: firstText(label.indications_and_usage, 'Not specified in label.'),
    dosageAndAdministration: firstText(label.dosage_and_administration, 'Not specified in label.'),
    contraindications: firstText(label.contraindications, 'None listed in label.'),
    warnings: firstText(label.warnings_and_cautions || label.warnings, 'Not specified in label.'),
    adverseReactions: firstText(label.adverse_reactions, 'Not specified in label.'),
    drugInteractions: firstText(label.drug_interactions, 'No drug interactions section in label.'),
    pregnancyAndLactation: firstText(
      label.pregnancy || label.nursing_mothers || label.lactation,
      'Not specified in label.'
    ),
    storageAndHandling: firstText(label.storage_and_handling, 'Store as directed on packaging.'),
  };
}

async function searchDrugLabels(query, limit = 10, userId = null) {
  const clean = query.trim();
  const key = `openfda:search:${clean.toLowerCase()}:${limit}`;

  const { data } = await getCachedOrFetch({
    key,
    source: 'openfda',
    ttlHours: 24,
    userId,
    action: 'drug_search',
    fetcher: async () => {
      const apiKeyParam = process.env.OPENFDA_API_KEY ? { api_key: process.env.OPENFDA_API_KEY } : {};
      const searchExpr = `openfda.brand_name:"${clean}" OR openfda.generic_name:"${clean}"`;
      try {
        const res = await fetchWithRetry(OPENFDA_BASE, {
          params: { ...apiKeyParam, search: searchExpr, limit },
        });
        return (res.results || []).map(normalizeLabel);
      } catch (err) {
        if (err.response?.status === 404) return [];
        throw err;
      }
    },
  });

  return data;
}

async function getDrugByNameOrId(identifier, userId = null) {
  const clean = identifier.trim();
  const key = `openfda:detail:${clean.toLowerCase()}`;

  const { data } = await getCachedOrFetch({
    key,
    source: 'openfda',
    ttlHours: 48,
    userId,
    action: 'drug_detail',
    fetcher: async () => {
      const apiKeyParam = process.env.OPENFDA_API_KEY ? { api_key: process.env.OPENFDA_API_KEY } : {};
      const searchExpr = `id:"${clean}" OR openfda.brand_name:"${clean}" OR openfda.generic_name:"${clean}"`;
      try {
        const res = await fetchWithRetry(OPENFDA_BASE, {
          params: { ...apiKeyParam, search: searchExpr, limit: 1 },
        });
        return res.results?.[0] ? normalizeLabel(res.results[0]) : null;
      } catch (err) {
        if (err.response?.status === 404) return null;
        throw err;
      }
    },
  });

  return data;
}

module.exports = { searchDrugLabels, getDrugByNameOrId };
