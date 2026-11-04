import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { fileURLToPath } from 'node:url';

const PHOTO = fileURLToPath(new URL('./fixtures/coche.jpg', import.meta.url));
const MOBILE = { width: 375, height: 812 };

async function fresh(page: Page) {
  await page.goto('/index.html#/');
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((r) => { const q = indexedDB.deleteDatabase('alligo-photos'); q.onsuccess = q.onerror = q.onblocked = () => r(null); });
  });
}

async function signIn(page: Page) {
  await expect(page.getByRole('heading', { name: 'Consola de asistencia' })).toBeVisible();
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Solicitudes' })).toBeVisible();
}

async function fillRequest(driver: Page, opts: { photo: boolean; family?: boolean }) {
  await driver.getByRole('button', { name: 'Necesito asistencia' }).click();
  await driver.getByRole('button', { name: /No, necesito ayuda con el vehículo/ }).click();
  await driver.getByLabel('Dirección o punto kilométrico').fill('A-6, km 23, sentido Madrid');
  await driver.getByRole('button', { name: 'Continuar' }).click();
  await driver.getByRole('radio', { name: /Avería/ }).check();
  await driver.getByRole('group', { name: '¿El coche puede seguir circulando?' }).getByRole('radio', { name: 'No', exact: true }).check();
  if (opts.family) {
    await driver.getByRole('button', { name: 'Una persona más' }).click();
    await driver.getByRole('button', { name: 'Una persona más' }).click();
    await driver.getByRole('checkbox', { name: /Viajan niños que necesitan sillita/ }).check();
    await driver.getByRole('button', { name: 'Un niño más' }).click();
  }
  await driver.getByLabel('Cuéntanos brevemente qué ha pasado').fill('El motor se ha parado y no arranca.');
  await driver.getByRole('button', { name: 'Continuar' }).click();
  await expect(driver.getByRole('heading', { name: 'Fotos del vehículo' })).toBeVisible();
  if (opts.photo) {
    await driver.locator('input[type=file]').first().setInputFiles(PHOTO);
    await expect(driver.getByRole('button', { name: 'Sustituir foto: Daño o avería de cerca' })).toBeVisible();
    await driver.getByRole('button', { name: 'Continuar con 1 foto' }).click();
  } else {
    await driver.getByRole('button', { name: 'Añadir más tarde' }).click();
  }
  await expect(driver.getByRole('heading', { name: 'Revisa y envía' })).toBeVisible();
}

test('recorrido de aceptación: conductora y gestor sobre el mismo expediente', async ({ context, page }) => {
  await fresh(page);
  // Manager tab is open *before* the driver submits: the case must arrive live.
  const manager = page;
  await manager.setViewportSize({ width: 1440, height: 900 });
  await manager.goto('/index.html#/gestor');
  await signIn(manager);

  const driver = await context.newPage();
  await driver.setViewportSize(MOBILE);
  await driver.goto('/conductor.html#/conductor');
  await fillRequest(driver, { photo: true, family: true });
  await expect(driver.getByText('3 personas, 2 niños con sillita')).toBeVisible();

  // The draft is not in the console before sending.
  await expect(manager.getByRole('link', { name: 'AG-0141' })).toHaveCount(0);

  await driver.getByRole('button', { name: 'Enviar solicitud de asistencia' }).click();
  await expect(driver.getByRole('heading', { name: /Solicitud recibida/ })).toBeVisible();
  await expect(driver.getByText('AG-0141')).toBeVisible();
  await expect(driver.getByText('Asistencia asignada')).toHaveCount(1); // only as a pending step, not as status
  await expect(driver.getByRole('heading', { name: 'Tu asistencia' })).toHaveCount(0);

  // Manager receives it without reloading, marked as new and announced.
  await expect(manager.getByText(/Nueva solicitud AG-0141/)).toBeVisible();
  await expect(manager.getByRole('row', { name: /AG-0141/ }).getByText('Nueva', { exact: true })).toBeVisible();
  await manager.getByRole('link', { name: 'AG-0141' }).click();
  await manager.getByRole('button', { name: 'Iniciar revisión' }).click();
  await expect(driver.getByRole('heading', { name: /Estamos revisando tu solicitud/ })).toBeVisible();

  await manager.getByLabel('Pregunta', { exact: true }).fill('¿En qué sentido de la vía estás exactamente?');
  await manager.getByRole('button', { name: 'Solicitar aclaración' }).click();
  await expect(manager.getByText(/Esperando respuesta desde las/)).toBeVisible();

  await expect(driver.getByRole('heading', { name: /Necesitamos un dato más/ })).toBeVisible();
  await expect(driver.getByText('¿En qué sentido de la vía estás exactamente?')).toBeVisible();
  await driver.getByLabel('Tu respuesta').fill('Sentido Madrid, justo después del puente.');
  await driver.getByRole('button', { name: 'Enviar respuesta' }).click();
  await expect(driver.getByRole('heading', { name: /Estamos revisando tu solicitud/ })).toBeVisible();

  await expect(manager.getByText('Sentido Madrid, justo después del puente.').first()).toBeVisible();
  await expect(manager.getByText('AG-0141: María ha respondido')).toBeVisible();
  await manager.getByLabel('Proveedor').selectOption('PR-1');
  await manager.getByLabel(/Llegada estimada, en minutos/).fill('25');
  // Children on board → the taxi comes pre-selected, with the reason.
  await expect(manager.getByText('Viajan 2 niños sin sillita: el taxi tiene que llevar 2 sillitas.')).toBeVisible();
  await expect(manager.getByRole('checkbox', { name: 'Enviar también un taxi con 2 sillitas' })).toBeChecked();
  // The policy cover is visible next to the case.
  await expect(manager.getByText('Grúa hasta 150 km')).toBeVisible();
  const assign = manager.getByRole('button', { name: 'Asignar proveedor' });
  await assign.dblclick(); // a double click must not dispatch twice

  await expect(driver.getByRole('heading', { name: /Asistencia asignada/ })).toBeVisible();
  await expect(driver.getByText('Grúas Norte Madrid').first()).toBeVisible();
  await expect(driver.getByText(/También va un taxi con 2 sillitas/)).toBeVisible();
  // The crew is shown like a ride-hailing app: driver, truck and plate, with a call button.
  await expect(driver.getByRole('link', { name: /^Llamar a (?!Mutua)/ })).toBeVisible();
  await expect(driver.getByText(/Grúa (plataforma|de arrastre) · \d{4} [A-Z]{3}/)).toBeVisible();
  await expect(driver.getByText(/hacia las \d\d:\d\d/i).first()).toBeVisible();

  await manager.getByRole('button', { name: 'Marcar asistencia en camino' }).click();
  await expect(driver.getByRole('heading', { name: /Asistencia en camino/ })).toBeVisible();
  await expect(driver.getByText(/Tu grúa está en camino/)).toBeVisible(); // notice of the manager's change
  await expect(driver.getByText(/Llega en \d+ min/)).toBeVisible();

  await manager.getByRole('button', { name: 'Completar la atención' }).click();
  await manager.getByRole('button', { name: 'Sí, completar' }).click();
  await expect(driver.getByRole('heading', { name: /Atención completada/ })).toBeVisible();

  // One assignment only, and every change attributed to a role.
  const timeline = manager.getByRole('region', { name: 'Cronología' }).or(manager.locator('section[aria-labelledby="tl-h"]'));
  await expect(timeline.getByText(/Asignado a Grúas Norte Madrid/)).toHaveCount(1);
  await expect(timeline.getByText('Conductor', { exact: true })).toHaveCount(2); // submitted + answered
  // Reopening the case later still shows the follow-up.
  await driver.reload();
  await expect(driver.getByRole('heading', { name: /Atención completada/ })).toBeVisible();

  // Two questions to close: score and an optional comment, visible to the manager.
  await driver.getByText('5', { exact: true }).click();
  await driver.getByLabel(/Algo que quieras contarnos/).fill('Rápidos y amables');
  await driver.getByRole('button', { name: 'Enviar valoración' }).click();
  await expect(driver.getByRole('heading', { name: 'Gracias por tu valoración' })).toBeVisible();
  await expect(manager.getByText('«Rápidos y amables»').first()).toBeVisible();
  await expect(manager.getByText(/Valoración: Muy bien \(5\/5\)/).first()).toBeVisible();
});

test('pedir ayuda sin fotos y recuperar un envío fallido sin duplicados', async ({ page }) => {
  await fresh(page);
  await page.setViewportSize(MOBILE);
  await page.goto('/conductor.html#/conductor');
  await page.getByRole('button', { name: 'Escenarios' }).click();
  await page.getByText('Fallar el próximo envío').click();
  await expect(page.getByRole('switch', { name: /Fallar el próximo envío/ })).toBeChecked();
  await page.getByRole('button', { name: 'Cerrar escenarios' }).click();
  await expect(page.getByRole('button', { name: 'Escenarios (fallo preparado)' })).toBeVisible();
  await fillRequest(page, { photo: false });
  await expect(page.getByText('Sin fotos. Puedes añadirlas después de enviar.')).toBeVisible();

  await page.getByRole('button', { name: 'Enviar solicitud de asistencia' }).click();
  await expect(page.getByText('No se ha enviado. Tus datos siguen guardados.')).toBeVisible();
  await expect(page.getByText('A-6, km 23, sentido Madrid')).toBeVisible(); // data kept

  await page.getByRole('button', { name: 'Reintentar el envío' }).click();
  await expect(page.getByRole('heading', { name: /Solicitud recibida/ })).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/index.html#/gestor');
  await signIn(page);
  await page.getByLabel('Buscar por expediente o matrícula').fill('4821 LKM');
  await expect(page.locator('tbody tr')).toHaveCount(1);

  // Help can be assigned without photos.
  await page.getByRole('link', { name: 'AG-0141' }).click();
  await page.getByRole('button', { name: 'Iniciar revisión' }).click();
  // Choosing a provider fills in its own estimate; emptying it leaves the arrival «pending».
  await page.getByLabel('Proveedor').selectOption({ index: 1 });
  await expect(page.getByLabel(/Llegada estimada, en minutos/)).toHaveValue(/^\d+$/);
  await page.getByLabel(/Llegada estimada, en minutos/).fill('');
  await page.getByRole('button', { name: 'Asignar proveedor' }).click();
  await expect(page.getByText('Llegada estimada: Pendiente de confirmar')).toBeVisible();
});

test('ubicación automática o escrita a mano y datos conservados al retroceder y cambiar de vista', async ({ browser }) => {
  const context = await browser.newContext({ permissions: [], viewport: MOBILE }); // geolocation not granted
  const page = await context.newPage();
  await fresh(page);
  await page.goto('/conductor.html#/conductor/comprobacion');
  await page.getByRole('button', { name: /No, necesito ayuda con el vehículo/ }).click();

  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('Escribe dónde estás')).toBeVisible(); // inline validation
  await expect(page.getByLabel('Dirección o punto kilométrico')).toBeFocused();

  await page.getByRole('button', { name: 'Usar mi ubicación' }).click();
  await expect(page.getByText(/No tenemos permiso para usar tu ubicación|No hemos podido obtener tu posición/)).toBeVisible();
  // Manual entry is always enough.
  await page.getByLabel('Dirección o punto kilométrico').fill('Calle de Alcalá 512, Madrid');
  await page.getByLabel(/Referencia/).fill('Junto a la gasolinera');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Cuéntanos brevemente qué ha pasado').fill('Pinchazo');

  await page.getByRole('link', { name: 'Atrás' }).click();
  await expect(page.getByLabel('Dirección o punto kilométrico')).toHaveValue('Calle de Alcalá 512, Madrid');

  // Switch role and come back: the draft is still there.
  await page.goto('/index.html#/gestor');
  await page.goto('/conductor.html#/conductor');
  await page.getByRole('button', { name: 'Continuar mi solicitud' }).click();
  await expect(page.getByLabel('Dirección o punto kilométrico')).toHaveValue('Calle de Alcalá 512, Madrid');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByLabel('Cuéntanos brevemente qué ha pasado')).toHaveValue('Pinchazo');
  await context.close();
});

test('«Usar mi ubicación» pide permiso, usa el GPS y convierte la posición en una dirección', async ({ browser }) => {
  const context = await browser.newContext({ viewport: MOBILE, permissions: ['geolocation'], geolocation: { latitude: 37.0412, longitude: -4.5873, accuracy: 15 } });
  const page = await context.newPage();
  let asked = '';
  await page.route('https://nominatim.openstreetmap.org/**', (route) => {
    asked = route.request().url();
    return route.fulfill({ json: { address: { road: 'Autovía A-45', town: 'Antequera', province: 'Málaga' } } });
  });
  await fresh(page);
  await page.goto('/conductor.html#/conductor/solicitud/ubicacion');
  await page.getByRole('button', { name: 'Usar mi ubicación' }).click();
  await expect(page.getByLabel('Dirección o punto kilométrico')).toHaveValue('Autovía A-45 · Antequera (Málaga)');
  expect(asked).toContain('lat=37.0412');
  // If the address lookup fails, the coordinates are kept and a reference is requested.
  await page.unroute('https://nominatim.openstreetmap.org/**');
  await page.route('https://nominatim.openstreetmap.org/**', (route) => route.abort());
  await page.getByLabel('Dirección o punto kilométrico').fill('');
  await page.getByRole('button', { name: 'Usar mi ubicación' }).click();
  await expect(page.getByLabel('Dirección o punto kilométrico')).toHaveValue(/Posición GPS 37\.04/);
  await expect(page.getByText(/Tenemos tu posición, pero no la dirección/)).toBeVisible();
  await context.close();
});

test('sin cobertura: la solicitud se guarda y se envía sola al volver la señal', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await fresh(page);
  await page.goto('/conductor.html#/conductor');
  await fillRequest(page, { photo: false });
  await page.getByRole('button', { name: 'Escenarios' }).click();
  await page.getByText('Sin cobertura').click();
  await page.getByRole('button', { name: 'Cerrar escenarios' }).click();
  await expect(page.getByText(/Sin conexión\. Guardamos lo que hagas/)).toBeVisible();
  await page.getByRole('button', { name: 'Enviar solicitud de asistencia' }).click();
  await expect(page.getByText('Sin conexión. Tu solicitud está guardada.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Esperando señal/ })).toBeDisabled();
  // Signal comes back → sent automatically, no duplicate.
  await page.getByRole('button', { name: /Escenarios/ }).click();
  await page.getByText('Sin cobertura').click();
  await expect(page.getByRole('heading', { name: /Solicitud recibida/ })).toBeVisible();
  await expect(page.getByText('AG-0141')).toBeVisible();
  const count = await page.evaluate(() => JSON.parse(localStorage.getItem('alligo-cases')!).data.cases.filter((c: { idempotencyKey: string; seeded?: boolean }) => !c.seeded).length);
  expect(count).toBe(1);
});

test('la rama de emergencia orienta al 112 sin llamar automáticamente', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await fresh(page);
  await page.goto('/conductor.html#/conductor/comprobacion');
  // One tap: the option itself is the call to 112 (the phone asks to confirm; nothing is automatic).
  const call = page.getByRole('link', { name: /Sí · Llamar al 112/ });
  await expect(call).toHaveAttribute('href', 'tel:112');
  // No intermediate screen: after the call she is still here and can ask for the tow.
  await page.getByRole('button', { name: /No, necesito ayuda con el vehículo/ }).click();
  await expect(page.getByRole('heading', { name: '¿Dónde estás?' })).toBeVisible();
});

test('después de enviar, la conductora avisa de un cambio y el gestor corrige los datos', async ({ context, page }) => {
  await fresh(page);
  const driver = page;
  await driver.setViewportSize(MOBILE);
  await driver.goto('/conductor.html#/conductor');
  await fillRequest(driver, { photo: false });
  await driver.getByRole('button', { name: 'Enviar solicitud de asistencia' }).click();
  await expect(driver.getByRole('heading', { name: /Solicitud recibida|Estamos revisando/ })).toBeVisible();

  // No editing in place: a short notice to the manager instead.
  await driver.getByRole('button', { name: 'Añadir o corregir algo' }).click();
  await driver.getByRole('button', { name: 'Me he movido de sitio' }).click();
  await driver.getByLabel('Tu aviso').pressSequentially('estoy en la salida 24');
  await driver.getByRole('button', { name: 'Enviar aviso' }).click();
  await expect(driver.getByText('Me he movido de sitio: estoy en la salida 24')).toBeVisible();
  await expect(driver.getByText(/pendiente de leer/)).toBeVisible();

  const manager = await context.newPage();
  await manager.setViewportSize({ width: 1440, height: 900 });
  await manager.goto('/index.html#/gestor');
  await signIn(manager);
  await expect(manager.locator('table').getByText('Aviso de María:')).toBeVisible();
  await manager.getByRole('link', { name: 'AG-0141' }).first().click();
  await expect(manager.getByRole('status').getByText('«Me he movido de sitio: estoy en la salida 24»')).toBeVisible();
  // The manager corrects the place: the notice is resolved and the driver sees what changed.
  await manager.getByRole('button', { name: 'Corregir datos' }).click();
  await manager.getByRole('dialog').getByLabel('Dirección o punto kilométrico').fill('A-6, km 24, salida 24');
  await manager.getByRole('dialog').getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(manager.getByRole('button', { name: 'Marcar como visto' })).toHaveCount(0);
  await expect(manager.getByText('Corregida por el gestor')).toBeVisible();

  await expect(driver.getByText(/Visto por el gestor a las \d\d:\d\d · ubicación actualizada/)).toBeVisible();
});

test('con la póliza vencida se avisa y se puede pedir ayuda igualmente', async ({ context, page }) => {
  await fresh(page);
  await page.setViewportSize(MOBILE);
  await page.goto('/conductor.html#/conductor');
  await page.getByRole('button', { name: 'Escenarios' }).click();
  await page.getByText('Póliza vencida').click();
  await page.getByRole('button', { name: 'Cerrar escenarios' }).click();
  await expect(page.getByText('Tu póliza venció el 31/10/2026')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Llamar a Mutua Solana' })).toHaveAttribute('href', 'tel:900000000');
  await fillRequest(page, { photo: false });
  await expect(page.getByText('Tu póliza está vencida')).toBeVisible();
  await page.getByRole('button', { name: 'Enviar solicitud de asistencia' }).click();
  await expect(page.getByRole('heading', { name: /Solicitud recibida/ })).toBeVisible();

  const manager = await context.newPage();
  await manager.setViewportSize({ width: 1440, height: 900 });
  await manager.goto('/index.html#/gestor');
  await signIn(manager);
  await expect(manager.locator('table').getByText('Póliza vencida')).toBeVisible();
});

test('cuando algo falla: grúa con retraso, sin grúa disponible y cancelación', async ({ context, page }) => {
  await fresh(page);
  const driver = page;
  await driver.setViewportSize(MOBILE);
  await driver.goto('/conductor.html#/conductor');

  // Late tow: honest message, then the new time the manager sends.
  await driver.getByRole('button', { name: 'Escenarios' }).click();
  await driver.getByRole('button', { name: /La grúa se retrasa/ }).click();
  await expect(driver.getByText('Va con retraso')).toBeVisible();
  const id = driver.url().split('/').pop()!;

  const manager = await context.newPage();
  await manager.setViewportSize({ width: 1440, height: 900 });
  await manager.goto('/index.html#/gestor');
  await signIn(manager);
  await manager.goto(`/index.html#/gestor/${id}`);
  await expect(manager.getByText('La grúa va con retraso')).toBeVisible();
  await manager.getByLabel('Nueva llegada, en minutos').fill('10');
  await manager.getByRole('button', { name: 'Enviar nueva hora' }).click();
  await expect(driver.getByText(/Con retraso ·/)).toBeVisible();
  await expect(driver.getByText(/nueva hora: hacia las \d\d:\d\d/)).toBeVisible();

  // She no longer needs it: confirm with a reason; the manager is told to stand the tow down.
  await driver.getByRole('button', { name: 'Ya no necesito ayuda' }).click();
  await driver.getByRole('dialog').getByText('El coche ya arranca').click();
  await driver.getByRole('dialog').getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(driver.getByRole('heading', { name: 'Solicitud cancelada' })).toBeVisible();
  await expect(manager.getByText(/María ya no necesita ayuda: «El coche ya arranca»/)).toBeVisible();

  // No provider available: told plainly, not left in silence.
  await driver.goto('/conductor.html#/conductor');
  await driver.getByRole('button', { name: 'Escenarios' }).click();
  await driver.getByRole('button', { name: /Sin grúa disponible/ }).click();
  await expect(driver.getByRole('heading', { name: 'Seguimos buscando grúa' })).toBeVisible();
});

test('un fallo al subir una foto no cambia el estado', async ({ context, page }) => {
  await fresh(page);
  await page.setViewportSize(MOBILE);
  await page.goto('/conductor.html#/conductor');
  await fillRequest(page, { photo: false });
  await page.getByRole('button', { name: 'Enviar solicitud de asistencia' }).click();
  await expect(page.getByRole('heading', { name: /Solicitud recibida/ })).toBeVisible();
  await page.evaluate(() => localStorage.setItem('alligo-demo', JSON.stringify({ v: 5, data: { failNextSubmit: false, failNextPhoto: true, latencyMs: 300, offline: false, policyExpired: false } })));
  await page.reload();
  await page.locator('input[type=file]').first().setInputFiles(PHOTO);
  await expect(page.getByText(/No se ha podido subir la foto/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /Solicitud recibida/ })).toBeVisible();
  await page.locator('input[type=file]').first().setInputFiles(PHOTO);
  await expect(page.getByRole('img', { name: 'Foto: Otra foto' })).toBeVisible();
  void context;
});

test('pantalla inicial: cada opción abre su producto y la consola pide iniciar sesión', async ({ page }) => {
  await fresh(page);
  await page.goto('/index.html');
  await expect(page.getByRole('heading', { name: '¿Qué quieres ver?' })).toBeVisible();
  await page.getByRole('link', { name: /Javier, gestor/ }).click();
  await signIn(page);
  // A request arriving from a presentation scenario shows up in the inbox.
  await page.getByRole('button', { name: 'Escenarios' }).click();
  await page.getByRole('button', { name: 'Llega una solicitud nueva' }).click();
  await expect(page.getByRole('link', { name: 'AG-0141' })).toBeVisible();
  // Signing out returns to the sign-in screen.
  await page.getByRole('button', { name: /Javier Navarro/ }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('heading', { name: 'Consola de asistencia' })).toBeVisible();

  await page.goto('/index.html');
  await page.getByRole('link', { name: /María, conductora/ }).click();
  // «Momento cero»: the driver app opens on the first question.
  await expect(page.getByRole('heading', { name: '¿Hay alguien herido o en peligro inmediato?' })).toBeVisible();

  // Back in the console: it only offers its own scenarios and never jumps to the driver app.
  await page.goto('/index.html#/gestor');
  await signIn(page);
  await page.getByRole('button', { name: 'Escenarios' }).click();
  await expect(page.getByText('Provocar errores')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Solicitud sin fotos/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Incidencia en curso/ }).click();
  await expect(page).toHaveURL(/index\.html#\/gestor\/AG-\d+/);
  await expect(page.getByRole('heading', { name: 'Siguiente paso' })).toBeVisible();
  await expect(page.getByText(/^Esperando respuesta desde/)).toBeVisible();
});

test.describe('accesibilidad (axe, WCAG 2.1 AA)', () => {
  for (const [name, url, viewport] of [
    ['pantalla inicial', '/index.html#/', { width: 1280, height: 900 }],
    ['inicio de sesión consola', '/index.html#/gestor', { width: 1280, height: 900 }],
    ['conductora comprobación', '/conductor.html#/conductor/comprobacion', { width: 360, height: 740 }],
    ['conductora inicio', '/conductor.html#/conductor', MOBILE],
    ['conductora ubicación', '/conductor.html#/conductor/solicitud/ubicacion', { width: 360, height: 740 }],
    ['conductora detalles', '/conductor.html#/conductor/solicitud/detalles', { width: 360, height: 740 }],
    ['conductora fotos', '/conductor.html#/conductor/solicitud/fotos', { width: 360, height: 740 }],
    ['conductora revisar', '/conductor.html#/conductor/solicitud/revisar', { width: 360, height: 740 }],
    ['gestor bandeja', '/index.html#/gestor', { width: 1280, height: 900 }],
    ['gestor detalle', '/index.html#/gestor/AG-0138', { width: 1280, height: 900 }],
  ] as const) {
    test(name, async ({ page }) => {
      if (name.startsWith('gestor')) await page.addInitScript(() => localStorage.setItem('alligo-session', JSON.stringify({ v: 1, data: { user: 'Javier Navarro' } })));
      await page.setViewportSize(viewport);
      await page.goto(url);
      await page.waitForTimeout(300);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
      // Nothing overflows horizontally at this width.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
