// Best-effort in-memory throttle shared by backend functions.
// Each function instance keeps its own counters, so this stops bursts from one
// caller rather than enforcing a hard global quota.
const buckets = new Map();

export function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || now - entry.firstAt >= windowMs) {
    buckets.set(key, { firstAt: now, count: 1 });
    // Keep the map from growing without bound.
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) {
        if (now - v.firstAt >= windowMs) buckets.delete(k);
      }
    }
    return false;
  }

  if (entry.count >= max) return true;
  entry.count++;
  return false;
}