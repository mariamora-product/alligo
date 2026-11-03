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
await p.goto('http://localhost:4173/index.html#/dividida'); await pause(1500);
const d = p.frameLocator('iframe[title="App de la conductora"]');
const m = p.frameLocator('iframe[title="Consola de la mutua"]');
// Console signs in
if (await m.getByRole('button', { name: 'Entrar' }).count()) await m.getByRole('button', { name: 'Entrar' }).click();
await pause(700);
// Driver asks for help
const slowType = async (loc, text) => { await loc.click(); await loc.pressSequentially(text, { delay: 35 }); };
if (await d.getByRole('button', { name: 'Necesito asistencia' }).count()) { await d.getByRole('button', { name: 'Necesito asistencia' }).click(); await pause(700); }
await pause(800);
await d.getByRole('button', { name: /No, necesito ayuda con el vehículo/ }).click(); await pause();
await slowType(d.getByLabel('Dirección o punto kilométrico'), 'A-6, km 23, sentido Madrid'); await pause(500);
await d.getByRole('button', { name: 'Continuar' }).click(); await pause();
await d.getByRole('radio', { name: /Avería/ }).check(); await pause(400);
await d.getByRole('group', { name: '¿El coche puede seguir circulando?' }).getByRole('radio', { name: 'No', exact: true }).check(); await pause(400);
await d.getByRole('button', { name: 'Una persona más' }).click(); await pause(300);
await d.getByRole('button', { name: 'Una persona más' }).click(); await pause(300);
await d.getByRole('checkbox', { name: /Viajan niños que necesitan sillita/ }).check(); await pause(500);
await slowType(d.getByLabel('Cuéntanos brevemente qué ha pasado'), 'El motor se ha parado y no arranca.');
await d.getByRole('button', { name: 'Continuar' }).click(); await pause();
await d.locator('input[type=file]').first().setInputFiles(PHOTO); await pause(1000);
await d.getByRole('button', { name: 'Continuar con 1 foto' }).click(); await pause(1200);
await d.getByRole('button', { name: 'Enviar solicitud de asistencia' }).click(); await pause(1800);
// Console receives and assigns
await m.getByRole('link', { name: 'AG-0141' }).first().click(); await pause(1200);
await m.getByRole('button', { name: 'Iniciar revisión' }).click(); await pause(1200);
await m.getByLabel('Proveedor').selectOption('PR-1'); await pause(1000);
await m.getByRole('button', { name: 'Asignar proveedor' }).click(); await pause(1500);
await m.getByRole('button', { name: 'Marcar asistencia en camino' }).click(); await pause(2200);
// Driver moved: urgent notice
await d.getByRole('button', { name: 'Añadir o corregir algo' }).scrollIntoViewIfNeeded();
await d.getByRole('button', { name: 'Añadir o corregir algo' }).click(); await pause(600);
await d.getByRole('button', { name: 'Me he movido de sitio' }).click(); await pause(300);
await d.getByLabel('Tu aviso').pressSequentially('estamos en la salida 24', { delay: 35 }); await pause(400);
await d.getByRole('button', { name: 'Enviar aviso' }).click(); await pause(1800);
// Manager corrects
await m.getByRole('button', { name: 'Corregir datos' }).click(); await pause(700);
const addr = m.getByRole('dialog').getByLabel('Dirección o punto kilométrico');
await addr.fill(''); await addr.pressSequentially('A-6, km 24, salida 24', { delay: 35 }); await pause(500);
await m.getByRole('dialog').getByRole('button', { name: 'Guardar cambios' }).click(); await pause(1800);
// Complete and rate
await m.getByRole('button', { name: 'Completar la atención' }).click(); await pause(600);
await m.getByRole('button', { name: 'Sí, completar' }).click(); await pause(1500);
await d.getByRole('heading', { name: /¿Cómo ha ido/ }).scrollIntoViewIfNeeded(); await pause(600);
await d.getByText('5', { exact: true }).click(); await pause(500);
await d.getByRole('button', { name: 'Enviar valoración' }).click(); await pause(2500);
await ctx.close(); await b.close();
