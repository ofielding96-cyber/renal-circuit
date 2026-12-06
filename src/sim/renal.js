// Shared renal model. EVERY number shown in the app (substance tracker, environments, simulator, investigations,
// data lab, graphs and feedback) is computed here, so the representations cannot contradict each other.
// Values are rounded typical values for a healthy adult, per minute, both kidneys. They are MODEL OUTPUTS for teaching,
// not measurements and not a diagnostic tool. See docs/SCIENTIFIC_DESIGN.md.

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ------------------------------------------------------------------------------------------- substances
// conc: g/dm³ in plasma (= mg/cm³). unit: what the tracker counts.
export const SUBSTANCES = [
  { id: 'water', name: 'Water', icon: '💧', unit: 'cm³', color: '#5fb8f0', shape: 'drop', filtered: true },
  { id: 'glucose', name: 'Glucose', icon: '⬡', unit: 'mg', color: '#f2c94c', shape: 'hexagon', filtered: true, conc: 1.0 },
  { id: 'urea', name: 'Urea', icon: '▲', unit: 'mg', color: '#b98cf0', shape: 'triangle', filtered: true, conc: 0.3 },
  { id: 'ions', name: 'Ions (sodium)', icon: '✚', unit: 'mg', color: '#4fd1a5', shape: 'plus', filtered: true, conc: 3.2 },
  { id: 'rbc', name: 'Red blood cells', icon: '⬤', unit: '% of cells', color: '#d94848', shape: 'disc', filtered: false },
  { id: 'protein', name: 'Large plasma proteins', icon: '✱', unit: 'mg', color: '#e98a4a', shape: 'star', filtered: false, conc: 70 }
];
export const SUB = Object.fromEntries(SUBSTANCES.map(s => [s.id, s]));

export const NORMAL = {
  plasma: 600,          // cm³ of plasma entering both kidneys per minute
  gfr: 120,             // cm³ filtered per minute
  tm: 375,              // glucose transport maximum, mg/min
  otherSolute: 0.2,     // mmol/min of other urinary solutes (potassium, creatinine…) kept constant
  adh: 0.75             // relative ADH level for a normally hydrated person
};
const UREA_MW = 60, NA_MW = 23;

/** collecting-duct water permeability (relative 0–1) for an ADH level a (0–1) */
export const permeability = (a) => 0.05 + 0.95 * clamp(a, 0, 1);
/** fraction of the water reaching the collecting duct that is reabsorbed */
export const ductWaterFraction = (a) => 0.975 * (1 - Math.exp(-4.5 * permeability(a)));

/**
 * One minute of kidney function.
 * opts: adh (0–1), plasmaGlucose (g/dm³), plasmaUrea, plasmaIons, gfr (cm³/min), capacity (PCT transport capacity, 0–1+)
 * Returns per-substance { entering, filtered, remainingBlood, reabsorbed, urine, bySegment } plus urine volume/concentrations.
 */
export function kidneyMinute(opts = {}) {
  const a = clamp(opts.adh ?? NORMAL.adh, 0, 1);
  const gfr = opts.gfr ?? NORMAL.gfr, plasma = NORMAL.plasma;
  const cap = Math.max(0, opts.capacity ?? 1);
  const pc = { glucose: opts.plasmaGlucose ?? SUB.glucose.conc, urea: opts.plasmaUrea ?? SUB.urea.conc, ions: opts.plasmaIons ?? SUB.ions.conc, protein: SUB.protein.conc };
  const out = {};
  // --- filtration: water and small solutes at plasma concentration; cells and large proteins stay in the blood
  const fil = { water: gfr, glucose: gfr * pc.glucose, urea: gfr * pc.urea, ions: gfr * pc.ions, rbc: 0, protein: 0 };
  const ent = { water: plasma, glucose: plasma * pc.glucose, urea: plasma * pc.urea, ions: plasma * pc.ions, rbc: 100, protein: plasma * pc.protein };
  // --- proximal convoluted tubule: active solute transport (needs energy, large surface area); water follows by osmosis
  const glucPCT = Math.min(fil.glucose, NORMAL.tm * cap);
  const naPCT = fil.ions * 0.65 * Math.min(1, cap);
  const solFrac = Math.min(1, cap);          // water follows the solute that has been reabsorbed
  const waterPCT = fil.water * 0.65 * solFrac;
  const ureaPCT = fil.urea * 0.40 * solFrac; // passive: urea becomes more concentrated as water leaves and some diffuses out
  // --- loop of Henle and DCT
  const waterLoop = fil.water * 0.15, naLoop = fil.ions * 0.25;
  const waterDCT = fil.water * 0.05, naDCT = fil.ions * 0.06;
  // --- collecting duct (ADH acts here)
  const waterToDuct = Math.max(0, fil.water - waterPCT - waterLoop - waterDCT);
  const waterDuct = waterToDuct * ductWaterFraction(a);
  const ureaToDuct = fil.urea - ureaPCT;
  const ureaDuct = ureaToDuct * 0.3 * a;
  const naToDuct = Math.max(0, fil.ions - naPCT - naLoop - naDCT);
  const naDuct = Math.min(naToDuct, fil.ions * 0.034);
  const seg = {
    water: { pct: waterPCT, loop: waterLoop, dct: waterDCT, duct: waterDuct },
    glucose: { pct: glucPCT, loop: 0, dct: 0, duct: 0 },
    urea: { pct: ureaPCT, loop: 0, dct: 0, duct: ureaDuct },
    ions: { pct: naPCT, loop: naLoop, dct: naDCT, duct: naDuct },
    rbc: { pct: 0, loop: 0, dct: 0, duct: 0 },
    protein: { pct: 0, loop: 0, dct: 0, duct: 0 }
  };
  SUBSTANCES.forEach(({ id }) => {
    const s = seg[id], re = s.pct + s.loop + s.dct + s.duct;
    out[id] = { entering: ent[id], filtered: fil[id], remainingBlood: ent[id] - fil[id], reabsorbed: re, urine: fil[id] - re, leaving: ent[id] - (fil[id] - re), bySegment: s };
  });
  const vol = out.water.urine;
  const mmol = out.urea.urine / UREA_MW + 2 * out.ions.urine / NA_MW + NORMAL.otherSolute;
  out.urineVolume = vol;                       // cm³/min
  out.urineOsm = mmol / vol * 1000;            // mOsm/dm³
  out.urineConc = { glucose: out.glucose.urine / vol, urea: out.urea.urine / vol, ions: out.ions.urine / vol, protein: 0 }; // g/dm³
  out.urineSoluteMmol = mmol;
  out.adh = a; out.permeability = permeability(a); out.ductFraction = ductWaterFraction(a);
  out.waterReabsorbedPct = out.water.reabsorbed / out.water.filtered * 100;
  return out;
}

/** cumulative state of the filtrate at each point along the nephron (for the tracker at each checkpoint) */
export const STAGES = [
  { id: 'artery', name: 'Blood entering the kidney', after: null },
  { id: 'capsule', name: 'Just filtered (Bowman’s capsule)', after: 'filter' },
  { id: 'afterPCT', name: 'After the first part of the tubule (PCT)', after: 'pct' },
  { id: 'afterLoop', name: 'After the loop of Henle and DCT', after: 'dct' },
  { id: 'urine', name: 'Urine (after the collecting duct)', after: 'duct' }
];
/** amount in the tubule (filtrate) and amount returned to blood so far, at a stage */
export function stageAmounts(k, stageId) {
  const order = ['pct', 'loop', 'dct', 'duct'], upto = { artery: -2, capsule: -1, afterPCT: 0, afterLoop: 2, urine: 3 }[stageId];
  const res = {};
  SUBSTANCES.forEach(({ id }) => {
    const s = k[id];
    if (upto === -2) { res[id] = { blood: s.entering, tubule: 0, reabsorbed: 0 }; return; }
    const re = order.slice(0, upto + 1).reduce((acc, seg) => acc + s.bySegment[seg], 0);
    res[id] = { blood: s.remainingBlood + re, tubule: s.filtered - re, reabsorbed: re };
  });
  return res;
}

/** conservation check used by tests and the tracker's own consistency badge */
export function conserved(k, tol = 1e-6) {
  return SUBSTANCES.every(({ id }) => {
    const s = k[id];
    return Math.abs(s.filtered - s.reabsorbed - s.urine) < tol && Math.abs(s.entering - s.urine - s.leaving) < tol && s.urine >= -tol && s.reabsorbed >= -tol;
  });
}

// ------------------------------------------------------------------------------------------- filtration barrier (inv. 1)
export const NFP_OTHER = { capsule: 15, oncotic: 30 }; // mmHg opposing filtration
export const netFiltrationPressure = (pCap) => Math.max(0, pCap - NFP_OTHER.capsule - NFP_OTHER.oncotic);
/** fraction of a particle's plasma concentration that appears in the filtrate (sieving coefficient) */
export const sieving = (radiusNm, permFactor = 1) => 1 / (1 + Math.exp((radiusNm - 2.6 * permFactor) / 0.15));
export const PARTICLES = [
  { id: 'water', name: 'Water', r: 0.15 }, { id: 'ions', name: 'Sodium ion', r: 0.2 }, { id: 'urea', name: 'Urea', r: 0.25 },
  { id: 'glucose', name: 'Glucose', r: 0.36 }, { id: 'myo', name: 'Small protein (myoglobin)', r: 1.9 },
  { id: 'albumin', name: 'Albumin (large plasma protein)', r: 3.6 }, { id: 'igg', name: 'Antibody (very large protein)', r: 5.5 },
  { id: 'rbc', name: 'Red blood cell', r: 3500 }
];
/** filtrate volume per minute (cm³) for a capillary pressure; 55 mmHg gives the normal 120 cm³/min */
export const filtrateVolume = (pCap, permFactor = 1) => 12 * netFiltrationPressure(pCap) * Math.min(1.5, permFactor);
/** amount of a substance filtered per minute (relative to plasma concentration 1) */
export const amountFiltered = (radiusNm, pCap, permFactor = 1) => filtrateVolume(pCap, permFactor) * sieving(radiusNm, permFactor);

// ------------------------------------------------------------------------------------------- homeostasis simulator
export const BODY = { water: 42, osm: 287, lo: 280, hi: 295, foodSolute: 0.65 };
export const SCENARIOS = {
  normal: { name: 'Normal hydration', drink: 1.6, exercise: 0, temp: 20, start: { water: 42 } },
  exercise: { name: 'Dehydration after exercise', drink: 0, exercise: 1, temp: 22, start: { water: 42 }, note: 'Exercise for the first hour, then rest.' , exerciseMins: 60 },
  hot: { name: 'Sweating on a hot day', drink: 0.5, exercise: 0, temp: 34, start: { water: 42 } },
  lowIntake: { name: 'Reduced water intake', drink: 0, exercise: 0, temp: 20, start: { water: 42 } },
  bigDrink: { name: 'Drinking a large volume of water', drink: 1.6, exercise: 0, temp: 20, start: { water: 42 }, bolus: { at: 10, cm3: 1000, over: 10 } },
  recovery: { name: 'Recovery after dehydration', drink: 1.6, exercise: 0, temp: 20, start: { water: 40.5 }, bolus: { at: 5, cm3: 1500, over: 90 } }
};
/** sweat rate (cm³/min): rises with temperature above ~28 °C and with exercise */
export const sweatRate = (temp, exercise) => clamp(0.35 + Math.max(0, temp - 28) * 0.8 + exercise * 15, 0, 25);
export const breathLoss = (exercise) => 0.28 + 0.3 * exercise;
export const SWEAT_OSM = 100; // mOsm per dm³ of sweat (ions, a little urea)

export function newBody(scn = SCENARIOS.normal) {
  const W = scn.start?.water ?? BODY.water;
  return { t: 0, W, S: BODY.water * BODY.osm, adh: NORMAL.adh, inW: 0, outW: 0, inS: 0, outS: 0, W0: W, S0: BODY.water * BODY.osm,
    lossBreath: 0, lossSweat: 0, lossUrine: 0, history: [] };
}
export const bodyOsm = (b) => b.S / b.W;
/** relative body cell volume (1 = normal): cells swell in dilute and shrink in concentrated body fluid (osmosis) */
export const cellVolume = (osm) => BODY.osm / osm;
export const adhTarget = (osm) => clamp(NORMAL.adh + (osm - BODY.osm) / 4, 0, 1);

/** advance the body one minute. ctl: { drink, exercise, temp, feedback, bolusNow } (drink in cm³/min) */
export function stepBody(b, ctl) {
  const P = bodyOsm(b);
  const target = ctl.feedback === false ? NORMAL.adh : adhTarget(P);
  b.adh += (target - b.adh) * (1 - Math.exp(-1 / 15));
  const k = kidneyMinute({ adh: b.adh });
  const sweat = sweatRate(ctl.temp, ctl.exercise), breath = breathLoss(ctl.exercise);
  const drink = (ctl.drink || 0) + (ctl.bolusNow || 0);
  const dW = (drink - sweat - breath - k.urineVolume) / 1000; // dm³
  const sweatS = sweat / 1000 * SWEAT_OSM, urineS = k.urineSoluteMmol;
  const dS = BODY.foodSolute - sweatS - urineS;
  b.W += dW; b.S += dS; b.t += 1;
  b.inW += drink / 1000; b.outW += (sweat + breath + k.urineVolume) / 1000; b.inS += BODY.foodSolute; b.outS += sweatS + urineS;
  b.lossBreath += breath; b.lossSweat += sweat; b.lossUrine += k.urineVolume;
  b.last = { P: bodyOsm(b), adh: b.adh, perm: k.permeability, reab: k.waterReabsorbedPct, urineVol: k.urineVolume, urineOsm: k.urineOsm, sweat, breath, drink, cell: cellVolume(bodyOsm(b)) };
  return b.last;
}
/** run a scenario for n minutes and return the history (used by the simulator graph and the tests) */
export function runScenario(id, n = 240, { feedback = true } = {}) {
  const scn = SCENARIOS[id], b = newBody(scn), hist = [];
  for (let i = 0; i < n; i++) {
    const ex = scn.exerciseMins != null ? (i < scn.exerciseMins ? scn.exercise : 0) : scn.exercise;
    const bolusNow = scn.bolus && i >= scn.bolus.at && i < scn.bolus.at + scn.bolus.over ? scn.bolus.cm3 / scn.bolus.over : 0;
    hist.push({ t: i + 1, ...stepBody(b, { drink: scn.drink, exercise: ex, temp: scn.temp, feedback, bolusNow }) });
  }
  return { body: b, hist };
}

// ------------------------------------------------------------------------------------------- dialysis
export const DIALYSIS_FLUIDS = {
  good: { name: 'Correctly made dialysis fluid', urea: 0, glucose: 1.0, na: 3.2, k: 0.08, note: 'Glucose and ions at normal blood concentrations; no urea.' },
  noGlucose: { name: 'Dialysis fluid with no glucose', urea: 0, glucose: 0, na: 3.2, k: 0.08, note: 'Glucose would diffuse out of the blood.' },
  badIons: { name: 'Dialysis fluid with too little sodium', urea: 0, glucose: 1.0, na: 2.0, k: 0.08, note: 'Sodium ions would be lost from the blood.' },
  urea: { name: 'Dialysis fluid containing urea', urea: 1.8, glucose: 1.0, na: 3.2, k: 0.08, note: 'No concentration gradient for urea.' }
};
export const PATIENT_START = { urea: 1.8, glucose: 1.0, na: 3.2, k: 0.25, protein: 70, rbc: 100 }; // g/dm³ (k: potassium raised)
// relative ease of crossing the dialysis membrane (KoA per unit area, cm³/min); proteins and cells cannot cross
const KOA = { urea: 1100, glucose: 650, na: 1000, k: 1000, protein: 0, rbc: 0 };
/** effective clearance (cm³/min) */
export function clearance(solute, { qb = 300, qd = 500, area = 1.8, refresh = true } = {}) {
  const koa = KOA[solute] * area / 1.8;
  const e = 1 - Math.exp(-koa / qb);
  return qb * e * (refresh ? qd / (qd + 0.5 * qb) : 0.15);
}
/** simulate a session; returns history of blood concentrations each 10 min and totals */
export function runDialysis({ fluid = 'good', minutes = 240, qb = 300, qd = 500, area = 1.8, refresh = true, ufLitres = 2 } = {}) {
  const V = 40000, F = DIALYSIS_FLUIDS[fluid];
  const c = { ...PATIENT_START }, start = { ...c }, hist = [{ t: 0, ...c }];
  const cd = { urea: F.urea, glucose: F.glucose, na: F.na, k: F.k, protein: 0, rbc: 0 };
  let removed = { urea: 0, glucose: 0, na: 0, k: 0, protein: 0, rbc: 0 };
  let dialysateUrea = F.urea; // without refresh the dialysate slowly fills with urea
  for (let t = 1; t <= minutes; t++) {
    ['urea', 'glucose', 'na', 'k', 'protein', 'rbc'].forEach(s => {
      const K = KOA[s] ? clearance(s, { qb, qd, area, refresh }) : 0;
      const cdi = s === 'urea' ? dialysateUrea : cd[s];
      const flux = K * (c[s] - cdi) / 1000; // g per minute (cm³/min × g/dm³ ÷ 1000)
      if (s !== 'rbc') { c[s] -= flux / (V / 1000); removed[s] += flux; }
      if (s === 'urea' && !refresh) dialysateUrea = Math.min(c.urea, dialysateUrea + flux / 20); // ≈20 dm³ of recirculated fluid
    });
    if (t % 10 === 0) hist.push({ t, ...c });
  }
  const urr = (start.urea - c.urea) / start.urea * 100;
  return { start, end: c, hist, removed, urr, ufLitres, fluid: F };
}
/** urea reduction ratio (%) */
export const ureaReductionRatio = (pre, post) => (pre - post) / pre * 100;

// ------------------------------------------------------------------------------------------- data lab tables
/** plasma / filtrate / urine concentrations (g/dm³) from the model at normal ADH, rounded for a data table */
export function filtrationTable(adh = NORMAL.adh) {
  const k = kidneyMinute({ adh });
  const r = (x, dp = 1) => Math.round(x * 10 ** dp) / 10 ** dp;
  return [
    { id: 'glucose', name: 'Glucose', plasma: SUB.glucose.conc, filtrate: SUB.glucose.conc, urine: r(k.urineConc.glucose) },
    { id: 'ions', name: 'Ions (sodium)', plasma: SUB.ions.conc, filtrate: SUB.ions.conc, urine: r(k.urineConc.ions) },
    { id: 'urea', name: 'Urea', plasma: SUB.urea.conc, filtrate: SUB.urea.conc, urine: r(k.urineConc.urea, 0) },
    { id: 'protein', name: 'Plasma protein', plasma: SUB.protein.conc, filtrate: 0, urine: 0 }
  ];
}
