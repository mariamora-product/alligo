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

/** The demo opens the console signed in; the sign-in screen only appears after «Sign out». */
async function signIn(page: Page) {
  const button = page.getByRole('button', { name: 'Sign in' });
  await expect(page.getByRole('heading', { name: 'Cases' }).or(button)).toBeVisible();
  if (await button.isVisible()) await button.click(); // only after an explicit «Sign out»
  await expect(page.getByRole('heading', { name: 'Cases' })).toBeVisible();
}

async function fillRequest(driver: Page, opts: { photo: boolean; family?: boolean }) {
  await driver.getByRole('button', { name: 'I need help' }).click();
  await driver.getByRole('button', { name: /No, I need help with the car/ }).click();
  await driver.getByLabel('Address or kilometre point').fill('A-6, km 23, towards Madrid');
  await driver.getByRole('button', { name: 'Continue' }).click();
  await driver.getByRole('radio', { name: /Breakdown/ }).check();
  await driver.getByRole('group', { name: 'What do you think it needs?' }).getByRole('radio', { name: /^A tow/ }).check();
  if (opts.family) {
    await driver.getByRole('button', { name: 'One more person' }).click();
    await driver.getByRole('button', { name: 'One more person' }).click();
    await driver.getByRole('checkbox', { name: /Children who need a child seat/ }).check();
    await driver.getByRole('button', { name: 'One more child' }).click();
  }
  await driver.getByLabel('Briefly tell us what happened').fill('The engine stopped and won’t start.');
  await driver.getByRole('button', { name: 'Continue' }).click();
  await expect(driver.getByRole('heading', { name: 'Photos of the car' })).toBeVisible();
  if (opts.photo) {
    await driver.locator('input[type=file]').first().setInputFiles(PHOTO);
    await expect(driver.getByRole('button', { name: 'Remove photo 1' })).toBeVisible();
    await expect(driver.getByRole('button', { name: /Add more/ })).toBeVisible();
    await driver.getByRole('button', { name: 'Continue with 1 photo' }).click();
  } else {
    await driver.getByRole('button', { name: 'Add them later' }).click();
  }
  await expect(driver.getByRole('heading', { name: 'Check and send' })).toBeVisible();
}

test('acceptance path: driver and agent on the same case', async ({ context, page }) => {
  await fresh(page);
  // Manager tab is open *before* the driver submits: the case must arrive live.
  const manager = page;
  await manager.setViewportSize({ width: 1440, height: 900 });
  await manager.goto('/index.html#/console');
  await signIn(manager);

  const driver = await context.newPage();
  await driver.setViewportSize(MOBILE);
  await driver.goto('/driver.html#/driver');
  await fillRequest(driver, { photo: true, family: true });
  await expect(driver.getByText('3 people, 2 children in child seats')).toBeVisible();

  // The draft is not in the console before sending.
  await expect(manager.getByRole('link', { name: 'AG-0141' })).toHaveCount(0);

  await driver.getByRole('button', { name: 'Send help request' }).click();
  await expect(driver.getByRole('heading', { name: /^Received/ })).toBeVisible();
  await expect(driver.getByText('AG-0141').first()).toBeVisible();
  await expect(driver.getByText('Assigned', { exact: true })).toHaveCount(1); // only as a pending step, not as status
  await expect(driver.getByRole('heading', { name: 'Your assistance' })).toHaveCount(0);

  // Manager receives it without reloading, marked as new and announced.
  await expect(manager.getByText(/AG-0141: new request/)).toBeVisible();
  await expect(manager.getByRole('row', { name: /AG-0141/ }).getByText('New', { exact: true })).toBeVisible();
  await manager.getByRole('link', { name: 'AG-0141' }).click();
  await manager.getByRole('button', { name: 'Start review' }).click();
  await expect(driver.getByRole('heading', { name: /^In review/ })).toBeVisible();

  await manager.getByRole('button', { name: /^Ask \S+ a question$/ }).first().click(); // asked from Messages, the only place it is offered
  await manager.getByLabel('Question', { exact: true }).fill('Which direction of the road are you on exactly?');
  await manager.getByRole('button', { name: 'Ask the question' }).click();
  await expect(manager.getByText(/Waiting for a reply since/)).toBeVisible();

  await expect(driver.getByRole('heading', { name: /^Awaiting your reply/ })).toBeVisible();
  await expect(driver.getByText('Which direction of the road are you on exactly?')).toBeVisible();
  await driver.getByLabel('Your reply').fill('Towards Madrid, just past the bridge.');
  await driver.getByRole('button', { name: 'Send reply' }).click();
  await expect(driver.getByRole('heading', { name: /^In review/ })).toBeVisible();

  await expect(manager.getByRole('region', { name: /^Messages/ }).getByText('Towards Madrid, just past the bridge.')).toBeVisible();
  await expect(manager.getByText('AG-0141: María has replied')).toBeVisible();
  await manager.getByLabel('Provider', { exact: true }).click(); await manager.getByRole('option', { name: /^North Madrid Towing/ }).click();
  await manager.getByLabel(/Estimated arrival, in minutes/).fill('25');
  // Children on board → the taxi comes pre-selected, with the reason.
  await expect(manager.getByText('2 children without a child seat: the taxi must bring 2 child seats.')).toBeVisible();
  await expect(manager.getByRole('checkbox', { name: 'Also send a taxi with 2 child seats' })).toBeChecked();
  // The policy cover is visible next to the case.
  await expect(manager.getByText('Towing up to 150 km')).toBeVisible();
  const assign = manager.getByRole('button', { name: 'Assign provider' });
  await assign.dblclick(); // a double click must not dispatch twice

  await expect(driver.getByRole('heading', { name: /^Assigned/ })).toBeVisible();
  await expect(driver.getByText('North Madrid Towing').first()).toBeVisible();
  await expect(driver.getByText(/Arrives around \d\d:\d\d · 2 child seats/)).toBeVisible();
  // Who is coming, one row each: vehicle and plate, or taxi and when. No names.
  await expect(driver.getByText(/call you on 600 000 000/)).toBeVisible(); // they call her, not the other way round
  await expect(driver.getByText(/(Flatbed|Wheel-lift) tow truck · \d{4} [A-Z]{3}/)).toBeVisible();
  await expect(driver.getByText(/around \d\d:\d\d/i).first()).toBeVisible();

  await manager.getByRole('button', { name: 'Mark as on its way' }).click();
  await expect(driver.getByRole('heading', { name: /^On the way/ })).toBeVisible();
  await expect(driver.getByText(/Your tow is on its way/)).toBeVisible(); // notice of the manager's change
  await expect(driver.getByText(/Arriving in \d+ min/)).toBeVisible();

  // Arrival first (no confetti: a calm «Your tow is here»), then the service can be completed.
  await expect(manager.getByRole('button', { name: 'Complete the service' })).toHaveCount(0);
  await manager.getByRole('button', { name: 'Mark as arrived' }).click();
  await expect(driver.getByRole('heading', { name: /^Arrived/ })).toBeVisible();
  await expect(driver.getByText('Your tow is here', { exact: true })).toBeVisible();
  await manager.getByRole('button', { name: 'Complete the service' }).click();
  await manager.getByRole('button', { name: 'Yes, complete' }).click();
  await expect(driver.getByRole('heading', { name: /^Completed/ })).toBeVisible();

  // One assignment only, and every change attributed to a role.
  const timeline = manager.getByRole('region', { name: 'Timeline' }).or(manager.locator('section[aria-labelledby="tl-h"]'));
  await expect(timeline.getByText(/Assigned to North Madrid Towing/)).toHaveCount(1);
  await expect(timeline.getByText(/^María · Driver$/)).toHaveCount(2); // submitted + answered
  // Reopening the case later still shows the follow-up.
  await driver.reload();
  await expect(driver.getByRole('heading', { name: /^Completed/ })).toBeVisible();

  // Two questions to close, sent by email; she can also answer here. Visible to the manager.
  await expect(driver.getByText(/We’ve emailed you two quick questions/)).toBeVisible();
  await driver.getByRole('button', { name: 'Answer here instead' }).click();
  await driver.getByText('5', { exact: true }).click();
  await driver.getByLabel(/Anything you’d like to tell us/).fill('Quick and friendly');
  await driver.getByRole('button', { name: 'Send rating' }).click();
  await expect(driver.getByRole('heading', { name: 'Thanks for your rating' })).toBeVisible();
  await expect(manager.getByText('“Quick and friendly”').first()).toBeVisible();
  await expect(manager.getByText(/Rating: Very good \(5\/5\)/).first()).toBeVisible();
});

test('asking for help without photos and recovering a failed send without duplicates', async ({ page }) => {
  await fresh(page);
  await page.setViewportSize(MOBILE);
  // The one-shot failure is no longer offered in Scenarios (too technical for a demo); the test arms it directly.
  await page.evaluate(() => localStorage.setItem('alligo-demo', JSON.stringify({ v: 5, data: { failNextSubmit: true, failNextPhoto: false, latencyMs: 700, offline: false, policyExpired: false } })));
  await page.goto('/driver.html#/driver');
  await expect(page.getByRole('button', { name: 'Scenarios (failure armed)' })).toBeVisible();
  await fillRequest(page, { photo: false });
  await expect(page.getByText('No photos. You can add them after sending.')).toBeVisible();

  await page.getByRole('button', { name: 'Send help request' }).click();
  await expect(page.getByText('It wasn’t sent. Your details are still saved.')).toBeVisible();
  await expect(page.getByText('A-6, km 23, towards Madrid')).toBeVisible(); // data kept

  await page.getByRole('button', { name: 'Try sending again' }).click();
  await expect(page.getByRole('heading', { name: /^Received/ })).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/index.html#/console');
  await signIn(page);
  await page.getByLabel(/^Search by key, plate/).fill('4821 LKM');
  await expect(page.locator('tbody tr')).toHaveCount(1);

  // Help can be assigned without photos.
  await page.getByRole('link', { name: 'AG-0141' }).click();
  await page.getByRole('button', { name: 'Start review' }).click();
  // Choosing a provider fills in its own estimate; emptying it leaves the arrival «to be confirmed».
  await page.getByLabel('Provider', { exact: true }).click(); await page.getByRole('option').nth(1).click();
  await expect(page.getByLabel(/Estimated arrival, in minutes/)).toHaveValue(/^\d+$/);
  await page.getByLabel(/Estimated arrival, in minutes/).fill('');
  await page.getByRole('button', { name: 'Assign provider' }).click();
  await expect(page.getByLabel('Request queue').or(page.locator('body')).getByText('To be confirmed', { exact: true }).first()).toBeVisible();
});

test('automatic or typed location, and details kept when going back and switching view', async ({ browser }) => {
  const context = await browser.newContext({ permissions: [], viewport: MOBILE }); // geolocation not granted
  const page = await context.newPage();
  await fresh(page);
  await page.goto('/driver.html#/driver/check');
  await page.getByRole('button', { name: /No, I need help with the car/ }).click();

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Tell us where you are')).toBeVisible(); // inline validation
  await expect(page.getByLabel('Address or kilometre point')).toBeFocused();

  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByText(/We don’t have permission to use your location|We couldn’t get your position/)).toBeVisible();
  // Manual entry is always enough.
  await page.getByLabel('Address or kilometre point').fill('Calle de Alcalá 512, Madrid');
  await page.getByLabel(/Landmark/).fill('Next to the petrol station');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Briefly tell us what happened').fill('Flat tyre');

  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page.getByLabel('Address or kilometre point')).toHaveValue('Calle de Alcalá 512, Madrid');

  // Switch role and come back: the draft is still there.
  await page.goto('/index.html#/console');
  await page.goto('/driver.html#/driver');
  await page.getByRole('button', { name: 'Continue my request' }).click();
  await expect(page.getByLabel('Address or kilometre point')).toHaveValue('Calle de Alcalá 512, Madrid');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Briefly tell us what happened')).toHaveValue('Flat tyre');
  await context.close();
});

test('«Use my location» asks for permission, uses GPS and turns the position into an address', async ({ browser }) => {
  const context = await browser.newContext({ viewport: MOBILE, permissions: ['geolocation'], geolocation: { latitude: 37.0412, longitude: -4.5873, accuracy: 15 } });
  const page = await context.newPage();
  let asked = '';
  await page.route('https://nominatim.openstreetmap.org/**', (route) => {
    asked = route.request().url();
    return route.fulfill({ json: { address: { road: 'Autovía A-45', town: 'Antequera', province: 'Málaga' } } });
  });
  await fresh(page);
  await page.goto('/driver.html#/driver/request/location');
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByLabel('Address or kilometre point')).toHaveValue('Autovía A-45 · Antequera (Málaga)');
  expect(asked).toContain('lat=37.0412');
  // If the address lookup fails, the coordinates are kept and a reference is requested.
  await page.unroute('https://nominatim.openstreetmap.org/**');
  await page.route('https://nominatim.openstreetmap.org/**', (route) => route.abort());
  await page.getByLabel('Address or kilometre point').fill('');
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByLabel('Address or kilometre point')).toHaveValue(/GPS position 37\.04/);
  await expect(page.getByText(/We have your position but not the address/)).toBeVisible();
  await context.close();
});

test('no signal: the request is saved and sends itself when the signal returns', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await fresh(page);
  await page.goto('/driver.html#/driver');
  await fillRequest(page, { photo: false });
  await page.getByRole('button', { name: 'Scenarios' }).click();
  await page.getByText('No signal').click();
  await page.getByRole('button', { name: 'Close scenarios' }).click();
  await expect(page.getByText(/No connection\. We’ll keep what you do/)).toBeVisible();
  await page.getByRole('button', { name: 'Send help request' }).click();
  await expect(page.getByText('No connection. Your request is saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Waiting for signal/ })).toBeDisabled();
  // Signal comes back → sent automatically, no duplicate.
  await page.getByRole('button', { name: /Scenarios/ }).click();
  await page.getByText('No signal').click();
  await expect(page.getByRole('heading', { name: /^Received/ })).toBeVisible();
  await expect(page.getByText('AG-0141').first()).toBeVisible();
  const count = await page.evaluate(() => JSON.parse(localStorage.getItem('alligo-cases')!).data.cases.filter((c: { idempotencyKey: string; seeded?: boolean }) => !c.seeded).length);
  expect(count).toBe(1);
});

test('the emergency branch points to 112 without calling automatically', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await fresh(page);
  await page.goto('/driver.html#/driver/check');
  // One tap: the option itself is the call to 112 (the phone asks to confirm; nothing is automatic).
  const call = page.getByRole('link', { name: /Yes · Call 112/ });
  await expect(call).toHaveAttribute('href', 'tel:112');
  // No intermediate screen: after the call she is still here and can ask for the tow.
  await page.getByRole('button', { name: /No, I need help with the car/ }).click();
  await expect(page.getByRole('heading', { name: 'Where are you?' })).toBeVisible();
});

test('after sending, the driver reports a change and the agent corrects the details', async ({ context, page }) => {
  await fresh(page);
  const driver = page;
  await driver.setViewportSize(MOBILE);
  await driver.goto('/driver.html#/driver');
  await fillRequest(driver, { photo: false });
  await driver.getByRole('button', { name: 'Send help request' }).click();
  await expect(driver.getByRole('heading', { name: /^(Received|In review)/ })).toBeVisible();

  // No editing in place: a short notice to the manager instead.
  await driver.getByRole('button', { name: 'Add or correct something' }).click();
  await driver.getByRole('button', { name: /^Location/ }).click();
  await driver.getByLabel('Where is the car now?').pressSequentially('I’m at exit 24');
  await driver.getByRole('button', { name: 'Send to the agent' }).click();
  await expect(driver.getByText('Location: I’m at exit 24', { exact: true })).toBeVisible();
  await expect(driver.getByText('Sent, not read yet')).toBeAttached(); // one grey tick

  const manager = await context.newPage();
  await manager.setViewportSize({ width: 1440, height: 900 });
  await manager.goto('/index.html#/console');
  await signIn(manager);
  await expect(manager.locator('table').getByText('María:', { exact: true })).toBeVisible();
  await manager.getByRole('link', { name: 'AG-0141' }).first().click();
  await expect(manager.getByRole('status').getByText('“Location: I’m at exit 24”')).toBeVisible();
  // The manager corrects the place: the notice is resolved and the driver sees what changed.
  await manager.getByRole('button', { name: 'Edit details' }).click();
  await manager.getByRole('dialog').getByLabel('Address or kilometre point').fill('A-6, km 24, exit 24');
  await manager.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(manager.getByRole('button', { name: 'Mark as read' })).toHaveCount(0);
  await expect(manager.getByText('Edited by the agent')).toBeVisible();

  await expect(driver.getByText(/^Read by the agent at \d\d:\d\d$/)).toBeAttached(); // two blue ticks
  await expect(driver.getByText('Location updated')).toBeVisible();
});

test('with an expired policy the driver is warned and can still ask for help', async ({ context, page }) => {
  await fresh(page);
  await page.setViewportSize(MOBILE);
  await page.goto('/driver.html#/driver');
  await page.getByRole('button', { name: 'Scenarios' }).click();
  await page.getByText('Expired policy').click();
  await page.getByRole('button', { name: 'Close scenarios' }).click();
  await expect(page.getByText('Your policy expired on 31/10/2026')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Call Solana Mutual' })).toHaveAttribute('href', 'tel:900000000');
  await fillRequest(page, { photo: false });
  await expect(page.getByText('Your policy has expired')).toBeVisible();
  await page.getByRole('button', { name: 'Send help request' }).click();
  await expect(page.getByRole('heading', { name: /^Received/ })).toBeVisible();

  const manager = await context.newPage();
  await manager.setViewportSize({ width: 1440, height: 900 });
  await manager.goto('/index.html#/console');
  await signIn(manager);
  await expect(manager.locator('table').getByText('Policy expired')).toBeVisible();
});

test('when things go wrong: late tow, no tow available and cancellation', async ({ context, page }) => {
  await fresh(page);
  const driver = page;
  await driver.setViewportSize(MOBILE);
  await driver.goto('/driver.html#/driver');

  // Late tow: honest message, then the new time the manager sends.
  await driver.getByRole('button', { name: 'Scenarios' }).click();
  await driver.getByRole('button', { name: /The tow is running late/ }).click();
  await expect(driver.getByText('Running late', { exact: true })).toBeVisible();
  const id = driver.url().split('/').pop()!;

  const manager = await context.newPage();
  await manager.setViewportSize({ width: 1440, height: 900 });
  await manager.goto('/index.html#/console');
  await signIn(manager);
  await manager.goto(`/index.html#/console/${id}`);
  await expect(manager.getByText('The tow is running late')).toBeVisible();
  await manager.getByLabel('New arrival, in minutes').fill('10');
  await manager.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(driver.getByText(/Running late/).first()).toBeVisible();
  await expect(driver.getByText(/new time: around \d\d:\d\d/)).toBeVisible();

  // She no longer needs it: confirm with a reason; the manager is told to stand the tow down.
  await driver.getByRole('button', { name: 'I no longer need help' }).click();
  await driver.getByRole('dialog').getByText('My car works again').click();
  await driver.getByRole('dialog').getByRole('button', { name: 'Yes, cancel' }).click();
  await expect(driver.getByRole('heading', { name: 'Cancelled' })).toBeVisible();
  await expect(manager.getByText(/María no longer needs help: “My car works again”/)).toBeVisible();

  // No provider available: told plainly, not left in silence.
  await driver.goto('/driver.html#/driver');
  await driver.getByRole('button', { name: 'Scenarios' }).click();
  await driver.getByRole('button', { name: /No tow available/ }).click();
  await expect(driver.getByRole('heading', { name: 'Still looking for a tow' })).toBeVisible();
});

test('a failed photo upload doesn’t change the status; a photo sent by mistake goes through the agent', async ({ context, page }) => {
  await fresh(page);
  await page.setViewportSize(MOBILE);
  await page.goto('/driver.html#/driver');
  await fillRequest(page, { photo: false });
  await page.getByRole('button', { name: 'Send help request' }).click();
  await expect(page.getByRole('heading', { name: /^Received/ })).toBeVisible();
  await page.evaluate(() => localStorage.setItem('alligo-demo', JSON.stringify({ v: 5, data: { failNextSubmit: false, failNextPhoto: true, latencyMs: 300, offline: false, policyExpired: false } })));
  await page.reload();
  await page.getByText('What you sent').click(); // photos live inside the summary card
  await page.locator('input[type=file]').first().setInputFiles(PHOTO);
  await expect(page.getByText(/We couldn’t upload the photo/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Received/ })).toBeVisible();
  await page.locator('input[type=file]').first().setInputFiles(PHOTO);
  await expect(page.getByRole('img', { name: 'Photo: Other photo' })).toBeVisible();
  // Once sent she can't delete it herself: she tells the agent, who decides.
  await expect(page.getByRole('button', { name: /^Remove photo/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add or correct something' }).click();
  await page.getByRole('button', { name: /^A photo was sent by mistake/ }).click();
  await page.getByRole('button', { name: 'Send to the agent' }).click(); // her only photo is already chosen
  await expect(page.getByText('Photo sent by mistake: Other photo', { exact: true })).toBeVisible();

  const manager = await context.newPage();
  await manager.setViewportSize({ width: 1440, height: 900 });
  await manager.goto('/index.html#/console/AG-0141');
  await signIn(manager);
  await manager.getByRole('button', { name: 'Remove the photo' }).click();
  await expect(manager.getByRole('button', { name: 'Remove the photo' })).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Photo: Other photo' })).toHaveCount(0);
  await expect(page.getByText('Photo removed', { exact: true })).toBeVisible();
});

test('start screen: each option opens its product; the console opens signed in', async ({ page }) => {
  await fresh(page);
  await page.goto('/index.html');
  await expect(page.getByRole('heading', { name: 'What would you like to see?' })).toBeVisible();
  await page.getByRole('link', { name: /Javier, agent/ }).click();
  await signIn(page);
  // A request arriving from a presentation scenario shows up in the inbox.
  await page.getByRole('button', { name: 'Scenarios' }).click();
  await page.getByRole('button', { name: 'A new case arrives' }).click();
  await expect(page.getByRole('link', { name: 'AG-0141' })).toBeVisible();

  await page.goto('/index.html');
  await page.getByRole('link', { name: /María, driver/ }).click();
  // On a wide screen the driver app is drawn inside a phone, with a way back and over to the console.
  await expect(page.getByRole('navigation', { name: 'Demo' }).getByRole('link', { name: 'Agent console' })).toBeVisible();
  // «Moment zero»: the driver app opens on the first question.
  await expect(page.frameLocator('iframe[title="allígo, the driver app"]').getByRole('heading', { name: 'Is anyone hurt or in immediate danger?' })).toBeVisible();

  // Back in the console: it only offers its own scenarios and never jumps to the driver app.
  await page.goto('/index.html#/console');
  await signIn(page);
  await page.getByRole('button', { name: 'Scenarios' }).click();
  await expect(page.getByText('Trigger failures')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Request without photos/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Case in progress/ }).click();
  await expect(page).toHaveURL(/index\.html#\/console\/AG-\d+/);
  await expect(page.getByRole('heading', { name: 'Next step' })).toBeVisible();
  await expect(page.getByText(/^Waiting for a reply since/)).toBeVisible();
});

test.describe('accessibility (axe, WCAG 2.1 AA)', () => {
  for (const [name, url, viewport] of [
    ['start screen', '/index.html#/', { width: 1280, height: 900 }],
    ['console sign-in', '/index.html#/console', { width: 1280, height: 900 }],
    ['driver safety check', '/driver.html#/driver/check', { width: 360, height: 740 }],
    ['driver home', '/driver.html#/driver', MOBILE],
    ['driver location', '/driver.html#/driver/request/location', { width: 360, height: 740 }],
    ['driver details', '/driver.html#/driver/request/details', { width: 360, height: 740 }],
    ['driver photos', '/driver.html#/driver/request/photos', { width: 360, height: 740 }],
    ['driver review', '/driver.html#/driver/request/review', { width: 360, height: 740 }],
    ['agent inbox', '/index.html#/console', { width: 1280, height: 900 }],
    ['agent case', '/index.html#/console/AG-0138', { width: 1280, height: 900 }],
  ] as const) {
    test(name, async ({ page }) => {
      if (name.startsWith('agent')) await page.addInitScript(() => localStorage.setItem('alligo-session', JSON.stringify({ v: 1, data: { user: 'Javier Navarro' } })));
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

test('the console opens signed in; Sign out is switched off in the demo', async ({ page }) => {
  await page.goto('/index.html#/console');
  await expect(page.getByRole('heading', { name: 'Cases' })).toBeVisible();
  await page.getByRole('button', { name: /Javier Navarro/ }).click();
  const out = page.getByRole('button', { name: /Sign out/ });
  await expect(out).toHaveAttribute('aria-disabled', 'true');
  await expect(out).toHaveAccessibleDescription('Not available in the demo');
  await out.click({ force: true }); // Playwright won't click an aria-disabled button unless forced
  await expect(page.getByRole('heading', { name: 'Cases' })).toBeVisible();
});

test('Status, Attention and Order dropdowns, open cases by default, the key column and J/K', async ({ page }) => {
  await fresh(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/index.html#/console');
  await signIn(page);
  await expect(page.getByRole('navigation', { name: 'Queues' })).toHaveCount(0); // no queues: one way to narrow
  await expect(page.getByRole('columnheader').first()).toHaveText('Key');

  // No «Needs attention» shortcut or group: the order and the Attention column carry it. Nothing ticked = open cases.
  await expect(page.getByRole('button', { name: /^Needs attention/ })).toHaveCount(0);
  await expect(page.getByText(/^\d+ open cases$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Order: Most urgent first' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);

  // Status as labels; closed cases by ticking Completed. The button then says what is chosen.
  await page.getByRole('button', { name: 'Status', exact: true }).click();
  await page.getByRole('group', { name: 'Status' }).getByRole('checkbox', { name: /Completed/ }).check();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Status: Completed' })).toBeVisible();
  await page.getByRole('button', { name: 'Order: Most urgent first' }).click();
  await page.getByRole('radio', { name: 'Oldest first' }).click(); // a single choice closes the list
  await expect(page.getByRole('radio', { name: 'Oldest first' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Order: Oldest first' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'COMPLETED' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click(); // next to the dropdowns, the only one
  await expect(page.getByRole('row').filter({ hasText: 'COMPLETED' })).toHaveCount(0);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);

  // J opens the first case of the list, then moves on; K goes back. The breadcrumb leads back.
  const ids = await page.locator('tbody tr td:first-child a').allTextContents();
  await page.locator('body').press('j');
  await expect(page).toHaveURL(new RegExp(`#/console/${ids[0]}$`));
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(`Cases/${ids[0]}`);
  await page.locator('body').press('j');
  await expect(page).toHaveURL(new RegExp(`#/console/${ids[1]}$`));
  await page.locator('body').press('k');
  await expect(page).toHaveURL(new RegExp(`#/console/${ids[0]}$`));
});

test('search beyond key and plate, what is chosen on the buttons, the filter in the address and in the queue pane', async ({ page }) => {
  await fresh(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/index.html#/console');
  await signIn(page);
  const search = page.getByLabel(/^Search by key, plate/);

  // A name without its accent finds the driver, and the row says why it is there.
  await search.fill('pena');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody tr').first()).toContainText('Driver: Jorge Peña');
  await expect(page).toHaveURL(/#\/console\?q=pena$/);

  // A closed case isn't among the open ones, but the empty list offers to look everywhere.
  await search.fill('7702 MFT');
  await expect(page.getByText('No open case matches “7702 MFT”.')).toBeVisible();
  await page.getByRole('button', { name: 'Search all cases (1)' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  // The button says what is chosen: every status reads «Status: All»; two or more are counted.
  await page.getByRole('button', { name: 'Status: All' }).click();
  const statusGroup = page.getByRole('group', { name: 'Status' });
  for (const s of ['Received', 'In review', 'Awaiting reply', 'Assigned', 'On the way']) await statusGroup.getByRole('checkbox', { name: new RegExp(s) }).uncheck();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Status: 3 selected' })).toHaveText('Status: 3');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('button', { name: 'Status', exact: true })).toBeVisible();

  // One ticked status is named on the button. Counts follow the search.
  await search.fill('north madrid');
  await page.getByRole('button', { name: 'Status', exact: true }).click();
  const status = page.getByRole('group', { name: 'Status' });
  await expect(status.getByRole('checkbox', { name: /Completed/ }).locator('xpath=..')).toContainText('1');
  await status.getByRole('checkbox', { name: /Completed/ }).check();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/q=north\+madrid&status=completed$/);
  await expect(page.getByRole('button', { name: 'Status: Completed' })).toBeVisible();

  // The filter survives a reload and opening a case: the queue pane (narrow) shows the same list, with one Filter and chips.
  await page.reload();
  await expect(search).toHaveValue('north madrid');
  await page.locator('tbody tr td:first-child a').first().click();
  const queue = page.getByRole('complementary', { name: 'Request queue' });
  await expect(queue.getByLabel(/^Search by key, plate/)).toHaveValue('north madrid');
  await expect(queue.getByRole('button', { name: 'Filter, 1 applied' })).toBeVisible();
  await expect(queue.getByRole('button', { name: 'Remove filter Status: Completed' })).toBeVisible();
  await expect(page).toHaveURL(/#\/console\/AG-\d+\?q=north\+madrid&status=completed$/);
  await queue.getByRole('button', { name: 'Remove filter Status: Completed' }).click();
  await expect(page).toHaveURL(/#\/console\/AG-\d+\?q=north\+madrid$/);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test('one message thread: the agent asks from the rail and the question lands in the thread', async ({ page }) => {
  await fresh(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/index.html#/console/AG-0138'); // in review
  await signIn(page);
  const messages = page.getByRole('region', { name: /^Messages/ });
  await expect(messages.getByText('No messages yet.', { exact: false })).toBeVisible();
  await messages.getByRole('button', { name: /^Ask Jorge a question/ }).click();
  await expect(page.getByLabel('Question', { exact: true })).toBeFocused();
  await page.getByLabel('Question', { exact: true }).fill('Is the smoke still coming out?');
  await page.getByRole('button', { name: 'Ask the question' }).click();
  await expect(messages.getByText('Is the smoke still coming out?')).toBeVisible();
  await expect(messages.getByText('Waiting for Jorge’s reply')).toBeVisible();
});

test('phones and the queue pane keep one Filter with chips; wide lists get the three dropdowns', async ({ page }) => {
  await fresh(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index.html#/console');
  await signIn(page);
  await expect(page.getByRole('button', { name: 'Status', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('group', { name: 'Status' }).getByRole('checkbox', { name: /Assigned/ }).check();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Filter, 1 applied' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Applied filters' })).toContainText('Assigned');
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole('button', { name: 'Status: Assigned' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Applied filters' })).toBeHidden();
});
