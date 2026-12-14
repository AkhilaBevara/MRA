const { fetchWithRetry, getCachedOrFetch } = require('./httpClient');

const CT_BASE = 'https://clinicaltrials.gov/api/v2/studies';

async function searchTrials({ condition, drug, status, phase, location, page = 1, limit = 10 }, userId = null) {
  const key = `ct:${condition || ''}:${drug || ''}:${status || ''}:${phase || ''}:${location || ''}:${page}:${limit}`;

  const { data } = await getCachedOrFetch({
    key,
    source: 'clinicaltrials',
    ttlHours: 12,
    userId,
    action: 'trial_search',
    fetcher: async () => {
      const params = {
        pageSize: limit,
        countTotal: true,
        format: 'json',
      };
      if (condition) params['query.cond'] = condition;
      if (drug) params['query.intr'] = drug;
      if (location) params['query.locn'] = location;
      if (status && status !== 'all') params['filter.overallStatus'] = status.toUpperCase();
      if (phase && phase !== 'all') params['query.term'] = `AREA[Phase]${phase}`;

      const res = await fetchWithRetry(CT_BASE, { params });
      const studies = (res.studies || []).map((s) => {
        const p = s.protocolSection || {};
        const idMod = p.identificationModule || {};
        const statusMod = p.statusModule || {};
        const descMod = p.descriptionModule || {};
        const designMod = p.designModule || {};
        const sponsorMod = p.sponsorCollaboratorsModule || {};
        const eligMod = p.eligibilityModule || {};
        const locMod = p.contactsLocationsModule || {};
        const outMod = p.outcomesModule || {};

        return {
          nctId: idMod.nctId,
          title: idMod.briefTitle || idMod.officialTitle || 'Untitled Study',
          status: statusMod.overallStatus || 'UNKNOWN',
          phase: (designMod.phases || []).join(', ') || 'N/A',
          sponsor: sponsorMod.leadSponsor?.name || 'Not specified',
          summary: descMod.briefSummary || 'No summary provided.',
          eligibilityCriteria: eligMod.eligibilityCriteria || 'Not specified.',
          locations: (locMod.locations || []).slice(0, 8).map((l) => ({
            facility: l.facility,
            city: l.city,
            country: l.country,
          })),
          primaryOutcomes: (outMod.primaryOutcomes || []).map((o) => o.measure),
          url: `https://clinicaltrials.gov/study/${idMod.nctId}`,
        };
      });

      return { total: res.totalCount || studies.length, trials: studies };
    },
  });

  return data;
}

module.exports = { searchTrials };
