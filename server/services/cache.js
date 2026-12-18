import NodeCache from 'node-cache';

const cache = new NodeCache({ stdTTL: 900, checkperiod: 120 });

export function getCached(key) {
  return cache.get(key);
}

export function setCached(key, value, ttlSeconds = 900) {
  cache.set(key, value, ttlSeconds);
}

export function clearTrendingCache() {
  const keys = cache.keys().filter((k) => k.startsWith('trending:'));
  if (keys.length) cache.del(keys);
}

export default cache;
