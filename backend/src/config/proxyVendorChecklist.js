/**
 * Proxy vendor bake-off checklist (embed in ops runbooks).
 */
module.exports = {
  checklist: [
    "Sticky session duration vs your worker lifetime",
    "Geo (UZ or acceptable egress region)",
    "SOCKS5 vs HTTP — matches https-proxy-agent / fetch",
    "Concurrent ports / IPs included in plan",
    "Pricing: per-GB vs per-IP-hour — overnight 2M is parallelism-heavy",
    "Measure safe RPS per IP before annual commit (use SAFE_RPS_PER_PROXY env)",
    "Dead IP replacement SLA",
  ],
};
