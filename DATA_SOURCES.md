# Fictional data and storage

## Fictional data

Everything is fictional. The interface does not announce it with labels ("demo", "simulated"): it presents
itself as a real product, and the sources are documented here.

| Data | Source | Where |
|---|---|---|
| Insurer | "Solana Mutual", the only insurer; phone 900 000 000 | `src/domain/seed.ts`, `providers.ts` |
| Driver | María Martín, policy MS-2024-4821 (valid until 31/03/2027, standard cover), grey SEAT León 4821 LKM (AI-generated photo, made with ChatGPT, in `public/vehicles/`, plate blanked) | `DEMO_DRIVER` |
| Cover | Standard (150 km tow, taxi, replacement car for 3 days, from km 0) and basic (50 km, no taxi or car, from 25 km) | `STANDARD_COVERAGE`, `BASIC_COVERAGE` |
| Background cases | 10 cases (AG-0131 … AG-0140) in varied statuses, with dates relative to load time | `generateSeed()` |
| Providers and crews | North Madrid Towing, Central 24h Assistance, South Recovery, with invented drivers and truck plates; a stable arrival estimate per case | `providers.ts` |
| Case photos | AI-generated images (no readable plates, no people) | `public/demo-photos/` |
| Scenario case | A-45, km 147, towards Málaga (Antequera), three people and one child | `EXAMPLE_DRAFT` |

Places and road names are real Spanish locations, since the product is set in Spain; everything else is in English.

The background cases are built **by applying actions through the real state machine**, so their timelines
follow the same rules as a new case.

**Location.** "Use my location" uses the browser's real GPS (with permission) and OpenStreetMap's public
reverse geocoder (Nominatim, © OpenStreetMap contributors). Maps use OpenStreetMap tiles with Leaflet. The
tow's position is interpolated between its departure and the estimated arrival time.

## Cases: localStorage

- Key `alligo-cases`: the list of sent cases and the next number.
- Key `alligo-driver`: the driver's draft (only on her device) and the cases sent from it.
- Key `alligo-demo`: "Scenarios" switches (prepared failures, no signal, expired policy).
- Key `alligo-session`: the agent's simulated session.

Every key is versioned; if the format changes, the app falls back to the initial data instead of failing.

**Cross-tab sync.** When one tab writes, the browser notifies the others (`storage` event) and they reload
the state. That way the split view (two iframes) and two tabs of the same browser see changes instantly.
**Limit:** there is no server. Another browser, another device or a private window do not share data.

The draft is never written to `alligo-cases`: the console cannot see it until it is sent.

## Photos: IndexedDB

- Before saving, each photo is reduced to a JPEG of at most 1280 px (about 100–250 KB).
- The bytes are stored in the IndexedDB database `alligo-photos`, keyed by the photo's ID.
- The case only stores **references** (`PhotoRef`: id, view, date, role). Example photos use a static URL
  instead of IndexedDB.
- IndexedDB is shared between tabs of the same origin, so the agent sees the photos the driver adds.

**On reload:** cases, draft and photos are still there. If someone clears the site's data, or opens the
console in another browser, the reference exists but the image does not. The interface says so ("Image not
available in this browser") instead of showing a broken image.

**Upload failures:** if a photo is not saved (can be triggered from "Scenarios"), the request does not change
status and a retry is offered. Photos are never required.

**Reset data:** regenerates the background cases, clears the draft, deletes the photos from IndexedDB and
turns off prepared failures.

## Swapping storage for an API

The interface only depends on `CaseRepository` (`src/state/repository.ts`): `list`, `get`, `subscribe`,
`submit` (idempotent by `idempotencyKey`), `apply`, `addPhoto`, `removePhoto`, `addUpdate`, `markUpdateSeen`,
`correct`, `rate`, `reviseEta`, `markSearching` and `reset`. The methods are already asynchronous and can fail,
as an API would. Connecting a backend means implementing an `ApiCaseRepository` and changing one line in
`src/state/cases.ts`. Photos would then be uploaded to object storage and `PhotoRef.src` would point to their URL.

**Emails.** Every address in the demo uses `example.com`, the domain reserved for examples, so none can reach a real
inbox, even if a company with the insurer's invented name exists.
