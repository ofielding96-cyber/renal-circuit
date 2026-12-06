// Static figures (SVG / HTML strings) for questions and the data lab. Pure functions – no DOM – so they can be tested in Node.
import { filtrationTable } from '../sim/renal.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** grouped bar chart. groups: [{ label, values:[n…] }], series: [{ name, colour, pattern }]. Patterns keep it readable without colour. */
export function barChartSVG({ groups, series, yMax, yStep, yLabel, title, width = 520, height = 300 }) {
  const L = 62, R = 12, T = title ? 30 : 12, B = 58, W = width - L - R, Hh = height - T - B;
  const gW = W / groups.length, bW = Math.min(34, (gW - 16) / series.length);
  const y = (v) => T + Hh - (v / yMax) * Hh;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title || 'Bar chart')}" class="barchart">`;
  s += '<defs>' + series.map((sr, i) => sr.pattern === 'hatch' ? `<pattern id="p${i}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${sr.colour}"/><line x1="0" y1="0" x2="0" y2="6" stroke="#fff" stroke-width="2"/></pattern>`
    : sr.pattern === 'dots' ? `<pattern id="p${i}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="${sr.colour}"/><circle cx="3" cy="3" r="1.3" fill="#fff"/></pattern>` : '').join('') + '</defs>';
  if (title) s += `<text x="${width / 2}" y="18" text-anchor="middle" font-size="14" font-weight="600" fill="currentColor">${esc(title)}</text>`;
  for (let v = 0; v <= yMax + 1e-9; v += yStep) {
    s += `<line x1="${L}" x2="${L + W}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity="${v === 0 ? 0.8 : 0.15}"/>`;
    s += `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="currentColor">${+v.toFixed(2)}</text>`;
  }
  s += `<text transform="translate(14 ${T + Hh / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="currentColor">${esc(yLabel)}</text>`;
  groups.forEach((g, gi) => {
    const x0 = L + gi * gW + (gW - bW * series.length) / 2;
    g.values.forEach((v, si) => {
      const sr = series[si], fill = sr.pattern ? `url(#p${si})` : sr.colour, top = y(Math.min(v, yMax));
      s += `<rect x="${x0 + si * bW}" y="${top}" width="${bW - 3}" height="${Math.max(0, T + Hh - top)}" fill="${fill}" stroke="currentColor" stroke-width="0.6"><title>${esc(g.label)}, ${esc(sr.name)}: ${v}</title></rect>`;
    });
    s += `<text x="${L + gi * gW + gW / 2}" y="${T + Hh + 16}" text-anchor="middle" font-size="12" fill="currentColor">${esc(g.label)}</text>`;
  });
  series.forEach((sr, i) => {
    const lx = L + i * (W / series.length);
    s += `<rect x="${lx}" y="${height - 22}" width="14" height="12" fill="${sr.pattern ? `url(#p${i})` : sr.colour}" stroke="currentColor" stroke-width="0.6"/><text x="${lx + 19}" y="${height - 12}" font-size="12" fill="currentColor">${esc(sr.name)}</text>`;
  });
  return s + '</svg>';
}

export const SERIES3 = [{ name: 'Blood plasma', colour: '#c0392b' }, { name: 'Filtrate', colour: '#e0a030', pattern: 'hatch' }, { name: 'Urine', colour: '#7d5fb2', pattern: 'dots' }];

/** table HTML. rows: [[cells…]], head: [..] */
export function tableHTML(head, rows, caption) {
  return `<table class="data">${caption ? `<caption>${esc(caption)}</caption>` : ''}<thead><tr>${head.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/** the model's healthy filtration data (rounded), used by questions and the data lab so they always agree */
export function filtrationData(adh) {
  return filtrationTable(adh).map(r => ({ ...r, plasma: +r.plasma.toFixed(1), filtrate: +r.filtrate.toFixed(1), urine: +r.urine.toFixed(1) }));
}
export const FILTRATION_TABLE_HTML = () => tableHTML(['Substance', 'Blood plasma (g/dm³)', 'Filtrate (g/dm³)', 'Urine (g/dm³)'],
  filtrationData().filter(r => r.id !== 'protein').map(r => [r.name, r.plasma, r.filtrate, r.urine]), 'Concentrations in a healthy person (model values)');
export const FILTRATION_BAR_SVG = () => barChartSVG({ title: 'Concentration in plasma, filtrate and urine', yLabel: 'Concentration (g/dm³)', yMax: 18, yStep: 2,
  groups: filtrationData().filter(r => r.id !== 'protein').map(r => ({ label: r.name.replace(' (sodium)', ''), values: [r.plasma, r.filtrate, r.urine] })), series: SERIES3 });
