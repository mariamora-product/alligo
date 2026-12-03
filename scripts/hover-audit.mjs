import { chromium } from 'playwright';
import fs from 'node:fs';
const B = 'http://localhost:4173';
const results = [];
const SEL = 'button, a, [role=option], [role=menuitem], label:has(input), tbody tr, summary';
const HELPERS = () => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const parse = (s) => { if (!s || s === 'transparent' || s === 'rgba(0, 0, 0, 0)') return null; cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return d[3] === 0 ? null : [d[0], d[1], d[2], d[3] / 255]; };
  const over = (t, b) => [t[0]*t[3] + b[0]*(1-t[3]), t[1]*t[3] + b[1]*(1-t[3]), t[2]*t[3] + b[2]*(1-t[3]), 1];
  const bgAt = (e) => { const st = []; for (let n = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c) { st.push(c); if (c[3] >= 1) break; } } let col = [255, 255, 255, 1]; for (const c of st.reverse()) col = over(c, col); return col; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126*f(c[0]) + 0.7152*f(c[1]) + 0.0722*f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  window.__h = { parse, over, bgAt, ratio, hex };
};
async function audit(p, screen) {
  await p.waitForTimeout(500);
  await p.evaluate(HELPERS);
  const n = await p.locator(SEL).count();
  for (let i = 0; i < n; i++) {
    const el = p.locator(SEL).nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    const box = await el.boundingBox(); if (!box || box.width < 4 || box.height < 4) continue;
    await el.scrollIntoViewIfNeeded().catch(() => {});
    const rest = await el.evaluate((e) => window.__h.hex(window.__h.bgAt(e))).catch(() => null);
    try { await el.hover({ timeout: 800 }); } catch { continue; }
    await p.waitForTimeout(200);
    const r = await el.evaluate((root) => {
      const { parse, over, bgAt, ratio, hex } = window.__h;
      const out = []; const seen = new Set();
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let t; (t = walker.nextNode());) {
        if (!t.nodeValue.trim()) continue; const e = t.parentElement; if (seen.has(e)) continue; seen.add(e);
        const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0 || e.closest('.sr-only')) continue;
        if (e.getBoundingClientRect().width === 0) continue;
        const bg = bgAt(e); let fg = parse(cs.color) || [0, 0, 0, 1]; if (fg[3] < 1) fg = over(fg, bg);
        const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
        out.push({ text: t.nodeValue.trim().slice(0, 40), fg: hex(fg), bg: hex(bg), ratio: +ratio(fg, bg).toFixed(2), need: size >= 24 || (bold && size >= 18.66) ? 3 : 4.5 });
      }
      return { texts: out, hoverBg: hex(bgAt(root)), html: root.outerHTML.slice(0, 120) };
    }).catch(() => null);
    if (!r) continue;
    for (const t of r.texts) results.push({ screen, ...t, restBg: rest, hoverBg: r.hoverBg, el: r.html.replace(/\s+/g, ' ') });
  }
  await p.mouse.move(1, 1);
}
const b = await chromium.launch();
let ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); let p = await ctx.newPage();
await p.goto(B + '/index.html#/'); await p.evaluate(() => localStorage.clear()); await p.reload();
await audit(p, 'landing');
await p.goto(B + '/index.html#/console'); await audit(p, 'inbox');
await p.getByRole('button', { name: 'Status', exact: true }).click(); await audit(p, 'status dropdown'); await p.keyboard.press('Escape');
await p.goto(B + '/index.html#/console?status=completed'); await audit(p, 'inbox filtered');
await p.getByRole('button', { name: 'Scenarios' }).click(); await audit(p, 'console scenarios'); await p.keyboard.press('Escape');
for (const id of ['AG-0139', 'AG-0136', 'AG-0134', 'AG-0131']) { await p.goto(B + '/index.html#/console/' + id); await audit(p, 'case ' + id); }
await p.goto(B + '/index.html#/console/AG-0139'); const sr = p.getByRole('button', { name: 'Start review' }); if (await sr.count()) await sr.click();
await p.getByLabel('Provider', { exact: true }).click(); await audit(p, 'provider listbox'); await p.keyboard.press('Escape');
await p.getByRole('button', { name: 'Scenarios' }).click(); await p.getByRole('button', { name: /Urgent notice from the driver/ }).click(); await p.waitForTimeout(800); await audit(p, 'case with notice');
await ctx.close();
ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); p = await ctx.newPage();
await p.goto(B + '/driver.html#/driver'); await p.evaluate(() => localStorage.clear()); await p.reload(); await audit(p, 'driver home');
await p.getByRole('button', { name: /^Scenarios/ }).click(); await audit(p, 'driver scenarios'); await p.getByRole('button', { name: 'Close scenarios' }).click();
await p.getByRole('button', { name: 'I need help' }).click(); await audit(p, 'driver safety');
await p.getByRole('button', { name: /No, I need help with the car/ }).click(); await p.getByLabel('Address or kilometre point').fill('A-6, km 23');
await p.getByRole('button', { name: 'Continue' }).click(); await audit(p, 'driver details');
await p.getByRole('radio', { name: /Breakdown/ }).check(); await p.getByRole('group', { name: 'What do you think it needs?' }).getByRole('radio', { name: /^A tow/ }).check();
await p.getByLabel('Briefly tell us what happened').fill('Engine stopped.'); await p.getByRole('button', { name: 'Continue' }).click(); await audit(p, 'driver photos');
await p.getByRole('button', { name: 'Add them later' }).click(); await audit(p, 'driver review');
await p.getByRole('button', { name: 'Send help request' }).click(); await p.getByRole('heading', { name: /^Received/ }).waitFor(); await audit(p, 'driver tracking');
await p.goto(B + '/driver.html#/driver/account'); await audit(p, 'driver account');
await b.close();
fs.writeFileSync(process.argv[2] || '/tmp/hover.json', JSON.stringify(results, null, 1));
const fails = results.filter((r) => r.ratio < r.need);
const g = {}; for (const f of fails) (g[`${f.fg} on ${f.bg} = ${f.ratio}:1 (need ${f.need})`] ??= []).push(f);
for (const [k, v] of Object.entries(g)) console.log(`${v.length}× ${k}\n   e.g. [${v[0].screen}] «${v[0].text}» in ${v[0].el}`);
console.log(results.length, 'text samples while hovered,', fails.length, 'failing');
const L = (h) => { const c = [1,3,5].map((i) => parseInt(h.slice(i, i+2), 16) / 255).map((v) => v <= 0.03928 ? v/12.92 : ((v+.055)/1.055)**2.4); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
const delta = (a, b) => { const x = L(a), y = L(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
const weak = {}; for (const r of results) { if (!r.restBg || r.restBg === r.hoverBg) continue; const d = delta(r.restBg, r.hoverBg); if (d < 1.1) (weak[`${r.restBg} → ${r.hoverBg} (${d.toFixed(3)})`] ??= new Set()).add(`[${r.screen}] ${r.el.slice(0, 70)}`); }
console.log('\nWEAK HOVERS (rest → hover, luminance ratio < 1.10):'); for (const [k, v] of Object.entries(weak)) console.log(`${k}\n   ${[...v].slice(0, 3).join('\n   ')}`);
const none = new Set(results.filter((r) => r.restBg && r.restBg === r.hoverBg && !/^<(tr|label)/.test(r.el)).map((r) => `[${r.screen}] ${r.el.slice(0, 80)}`));
console.log('\nNO BACKGROUND CHANGE ON HOVER:', none.size); for (const x of [...none].slice(0, 40)) console.log('   ' + x);
