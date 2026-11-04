// Records the full walkthrough in the split view (needs `npm run build && npx vite preview --port 4173`).
// Output: a .webm in /tmp/rec; convert with ffmpeg to mp4.
import { chromium } from 'playwright';
const PHOTO = new URL('../e2e/fixtures/coche.jpg', import.meta.url).pathname;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: '/tmp/rec', size: { width: 1440, height: 900 } } });
const p = await ctx.newPage();
const pause = (ms = 900) => p.waitForTimeout(ms);
await p.goto('http://localhost:4173/index.html#/');
await p.evaluate(() => localStorage.clear());
await p.goto('http://localhost:4173/index.html#/split'); await pause(1500);
const d = p.frameLocator('iframe[title="Driver app"]');
const m = p.frameLocator('iframe[title="Insurer console"]');
// Console signs in
if (await m.getByRole('button', { name: 'Sign in' }).count()) await m.getByRole('button', { name: 'Sign in' }).click();
await pause(700);
// Driver asks for help
const slowType = async (loc, text) => { await loc.click(); await loc.pressSequentially(text, { delay: 35 }); };
if (await d.getByRole('button', { name: 'I need help', exact: true }).count()) { await d.getByRole('button', { name: 'I need help', exact: true }).click(); await pause(700); }
await pause(800);
await d.getByRole('button', { name: /No, I need help with the car/ }).click(); await pause();
await slowType(d.getByLabel('Address or kilometre point'), 'A-6, km 23, towards Madrid'); await pause(500);
await d.getByRole('button', { name: 'Continue' }).click(); await pause();
await d.getByRole('radio', { name: /Breakdown/ }).check(); await pause(400);
await d.getByRole('group', { name: 'Can the car still be driven?' }).getByRole('radio', { name: 'No', exact: true }).check(); await pause(400);
await d.getByRole('button', { name: 'One more person' }).click(); await pause(300);
await d.getByRole('button', { name: 'One more person' }).click(); await pause(300);
await d.getByRole('checkbox', { name: /Children who need a child seat/ }).check(); await pause(500);
await slowType(d.getByLabel('Briefly tell us what happened'), 'The engine stopped and won’t start.');
await d.getByRole('button', { name: 'Continue' }).click(); await pause();
await d.locator('input[type=file]').first().setInputFiles(PHOTO); await pause(1000);
await d.getByRole('button', { name: 'Continue with 1 photo' }).click(); await pause(1200);
await d.getByRole('button', { name: 'Send help request' }).click(); await pause(1800);
// Console receives and assigns
await m.getByRole('link', { name: 'AG-0141' }).first().click(); await pause(1200);
await m.getByRole('button', { name: 'Start review' }).click(); await pause(1200);
await m.getByLabel('Provider').selectOption('PR-1'); await pause(1000);
await m.getByRole('button', { name: 'Assign provider' }).click(); await pause(1500);
await m.getByRole('button', { name: 'Mark help as on the way' }).click(); await pause(2200);
// Driver moved: urgent notice
await d.getByRole('button', { name: 'Add or correct something' }).scrollIntoViewIfNeeded();
await d.getByRole('button', { name: 'Add or correct something' }).click(); await pause(600);
await d.getByRole('button', { name: 'I’ve moved' }).click(); await pause(300);
await d.getByLabel('Your notice').pressSequentially('we’re at exit 24', { delay: 35 }); await pause(400);
await d.getByRole('button', { name: 'Send notice' }).click(); await pause(1800);
// Manager corrects
await m.getByRole('button', { name: 'Correct details' }).click(); await pause(700);
const addr = m.getByRole('dialog').getByLabel('Address or kilometre point');
await addr.fill(''); await addr.pressSequentially('A-6, km 24, exit 24', { delay: 35 }); await pause(500);
await m.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click(); await pause(1800);
// Complete and rate
await m.getByRole('button', { name: 'Complete the service' }).click(); await pause(600);
await m.getByRole('button', { name: 'Yes, complete' }).click(); await pause(1500);
await d.getByRole('heading', { name: /How did it go/ }).scrollIntoViewIfNeeded(); await pause(600);
await d.getByText('5', { exact: true }).click(); await pause(500);
await d.getByRole('button', { name: 'Send rating' }).click(); await pause(2500);
await ctx.close(); await b.close();
