/**
 * Freezes an object graph so a cached value shared by every request cannot be changed by one of them.
 * In strict-mode code (the SSR bundle) a write then throws instead of leaking into later responses.
 */
function deepFreeze(value) {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const item of Object.values(value)) deepFreeze(item);
  return value;
}

module.exports = deepFreeze;
