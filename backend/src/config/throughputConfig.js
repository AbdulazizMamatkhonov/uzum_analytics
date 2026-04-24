/**
 * Throughput planning helpers (1 GraphQL op per product).
 * requiredRps ≈ productsTotal / windowSeconds
 */
function requiredRps(productsTotal, windowHours) {
  const sec = Math.max(1, windowHours * 3600);
  return productsTotal / sec;
}

function proxyPoolSize(targetRps, safeRpsPerIp, headroom = 1.35) {
  if (!safeRpsPerIp || safeRpsPerIp <= 0) return null;
  return Math.ceil((targetRps / safeRpsPerIp) * headroom);
}

module.exports = {
  requiredRps,
  proxyPoolSize,
  /** Override via env for bake-off notes */
  envSafeRpsPerIp: () => {
    const n = Number(process.env.SAFE_RPS_PER_PROXY);
    return Number.isFinite(n) && n > 0 ? n : null;
  },
};
