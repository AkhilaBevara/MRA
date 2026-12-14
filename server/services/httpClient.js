const axios = require('axios');
const ApiCache = require('../models/ApiCache');
const UsageLog = require('../models/UsageLog');

const http = axios.create({
  timeout: 15000,
  headers: {
    'User-Agent': 'MedicineResearchAssistant/1.0',
  },
});

async function fetchWithRetry(url, options = {}, retries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await http.get(url, options);
      return response.data;
    } catch (err) {
      lastErr = err;
      const status = err.response?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

async function getCachedOrFetch({ key, source, ttlHours = 24, userId = null, action = 'api_fetch', fetcher }) {
  const cached = await ApiCache.findOne({ key, expiresAt: { $gt: new Date() } }).lean();
  if (cached) {
    UsageLog.create({ user: userId, action, service: source, cacheHit: true, status: 'success' }).catch(() => {});
    return { data: cached.data, cacheHit: true };
  }

  try {
    const data = await fetcher();
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
    await ApiCache.findOneAndUpdate(
      { key },
      { key, source, data, expiresAt },
      { upsert: true, new: true }
    );
    UsageLog.create({ user: userId, action, service: source, cacheHit: false, status: 'success' }).catch(() => {});
    return { data, cacheHit: false };
  } catch (err) {
    UsageLog.create({
      user: userId,
      action,
      service: source,
      cacheHit: false,
      status: 'error',
      errorMessage: err.message,
    }).catch(() => {});
    throw err;
  }
}

module.exports = { fetchWithRetry, getCachedOrFetch };
