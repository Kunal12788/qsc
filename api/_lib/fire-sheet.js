// The arithmetic of a fire assay (gold) sheet. The same rules are in js/app.js for the live
// figures on the page; the server always works them out again before saving.
//
// Check samples: Delta = weight before melting - cornet weight after (mg, 3 decimals).
// Mean delta = the average of the ticked check samples (3 decimals).
// Each test: Fineness = (cornet wt + mean delta) / test sample wt x 1000, cut (not rounded) to 1 decimal.
// Mean = the average of the job's two shown finenesses, cut to 1 decimal. Pass when Mean >= purity.

const round3 = (n) => Math.round(Number(n) * 1000) / 1000;
// Cut to 1 decimal: 917.29 -> 917.2 (a tiny allowance so 917.1 stored as 917.09999... stays 917.1)
const cut1 = (n) => Math.floor(Number(n) * 10 + 1e-6) / 10;
function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
// "22K 916" -> 916, "24K 999" -> 999, "18K 750" -> 750
function purityValue(purity) {
  const m = String(purity || '').match(/(\d{3})(?!.*\d{3})/);
  return m ? Number(m[1]) : null;
}
function checkDelta(c) {
  const before = num(c && c.before), after = num(c && c.after);
  if (before === null || after === null || before <= 0 || after <= 0) return null;
  return round3(before - after);
}
function meanDelta(checks) {
  const ds = (checks || []).filter((c) => c && c.selected).map(checkDelta).filter((d) => d !== null);
  if (!ds.length) return null;
  return round3(ds.reduce((a, b) => a + b, 0) / ds.length);
}
function fineness(test, md) {
  const tw = num(test && test.testWt), cw = num(test && test.cornetWt);
  if (tw === null || cw === null || tw <= 0 || cw <= 0 || md === null) return null;
  return cut1(((cw + md) / tw) * 1000);
}
function jobResult(job, md, pv) {
  const fs = (job.tests || []).map((t) => fineness(t, md));
  if (fs.length !== 2 || fs.some((f) => f === null)) return null;
  const mean = cut1((fs[0] + fs[1]) / 2);
  return { finenesses: fs, mean, passed: pv !== null && mean >= pv };
}

module.exports = { round3, cut1, num, purityValue, checkDelta, meanDelta, fineness, jobResult };
