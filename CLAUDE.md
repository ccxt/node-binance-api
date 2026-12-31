# CLAUDE.md

Guidance for AI coding agents working in this repository.

## What this is

`node-binance-api` is a typed SDK for the Binance REST APIs and WebSockets (spot, margin, wallet, USDⓈ-M futures, COIN-M futures). It is published to npm as ESM and CommonJS. For how to *use* the library, read [llms-full.txt](llms-full.txt).

## Layout

- `src/node-binance-api.ts` – the whole library: one `Binance` class, about 8,000 lines. Search it, do not read it top to bottom.
- `src/types.ts` – exported types.
- `tests/` – mocha tests, see below.
- `examples/` – runnable usage samples.
- `dist/` – build output, not committed. Never edit it.
- `deprecated/` – the old callback-based implementation, kept for reference only.
- `README.md` – user documentation, ending with a generated table of every method and its endpoint.
- `llms.txt`, `llms-full.txt` – documentation for AI assistants.

## Commands

| Task | Command |
| --- | --- |
| Type-check | `npx tsc --noEmit -p .` |
| Lint | `npm run lint` |
| Build (ESM, CJS, types) | `npm run build` |
| Static tests, TypeScript (nock, no network) | `npm run ts-test-static` |
| Static tests, built ESM output | `npm run static-test` |
| Signature tests | `npm run crypto-tests` |
| Stream URL tests (no network) | `npm run ws-tests-migration` |
| Websocket lifecycle tests (local server, no network) | `npm run ws-tests-lifecycle` |
| CommonJS smoke test (needs a build) | `npm run test-cjs` |
| Live REST tests (network, keys) | `npm run ts-test-live` |
| Live websocket tests (network) | `npm run ws-live-tests` |

Run type-check, lint and `ts-test-static` after every change to `src/`. `static-test` and `test-cjs` run against `dist/`, so build first.

## How requests are made

Pick the helper by base path and security type; never build urls by hand:

| Base | Public | API key only | Signed |
| --- | --- | --- | --- |
| `/api/` (spot) | `publicSpotRequest` | – | `privateSpotRequest` |
| `/sapi/` (wallet, margin) | `publicRequest(this.sapi + path)` | `apiRequest` | `privateSapiRequest` |
| `/fapi/` (USDⓈ-M) | `publicFuturesRequest` | `marketDataFuturesRequest` | `privateFuturesRequest` |
| `/dapi/` (COIN-M) | `publicDeliveryRequest` | `marketDataDeliveryRequest` | `privateDeliveryRequest` |
| spot WebSocket API | `wsApiRequest(method, params)` | `{ apiKey: true }` | `{ signed: true }` |

A wallet or margin endpoint sent through `privateSpotRequest` goes to `/api/...` and returns 404. This has been a real bug here; `/sapi` endpoints must use `privateSapiRequest`.

## Conventions

- Method prefixes: none = spot, `mg` = margin, `futures` = USDⓈ-M, `delivery` = COIN-M, `ws` = spot WebSocket API.
- Signature shape: required fields first, then `params: Dict = {}` last, merged into the request with `this.extend(request, params)` so callers can pass any Binance parameter. Do not mutate the caller's `params` in new code.
- Every method that places an order must default the client id to the broker prefix when the caller gives none: `this.SPOT_PREFIX + this.uuid22()` for spot and margin (`newClientOrderId`, and for order lists the list id plus every leg, see `addOrderListClientIds`), `this.CONTRACT_PREFIX + this.uuid22()` for futures (`newClientOrderId` or `clientAlgoId`). Never change the prefix values.
- Environments are chosen through `getSpotUrl()`, `getFapiUrl()`, `getDapiUrl()`, `getStreamUrl()`, `getFStreamUrl()` and friends, which handle `demo` and `test`. `/sapi` has no demo or testnet host.
- USDⓈ-M websocket streams are split into `/public`, `/market` and `/private` endpoints; `classifyFuturesStream` decides which one a stream belongs to.
- Signatures: `generateSignature(query, false)` returns the raw signature (hex for HMAC, base64 for RSA/Ed25519). Url-encode it only where it is placed in a url; form bodies and WebSocket API payloads take it raw.
- Batch-modify payloads (`PUT batchOrders`) need every scalar as a string; use `stringifyBatchOrders`.
- Errors from REST calls are `Error` objects whose message is Binance's raw response body.
- Style: 4-space indent, single quotes, semicolons, JSDoc with an `@see` link to the Binance docs page for each endpoint method. ESLint enforces the rest.

## Adding or changing an endpoint

1. Check the current Binance docs or changelog for the path, verb, security type and parameter names (they are case sensitive, e.g. `algoId`).
2. Add the method next to its siblings in `src/node-binance-api.ts`, using the request helper from the table above.
3. Add a static test in `tests/binance-class-static.test.ts` asserting the intercepted url (and body for POST). The nock setup there only intercepts GET, POST and DELETE.
4. Add a row to the "Available endpoints" tables at the end of `README.md` and to the matching sections of `llms-full.txt`.
5. Run type-check, lint and the static tests.

## Live testing

- Use Binance Demo Trading: `new Binance({ APIKEY, APISECRET, demo: true })`, with keys from https://demo.binance.com. It supports spot, USDⓈ-M and COIN-M order placement and all user data streams.
- Read keys from environment variables. Never write keys into the repository, tests or docs.
- Demo cannot exercise `/sapi` (wallet, margin) endpoints; a demo key gets `-2008 Invalid Api-Key ID` from production, which still proves the route exists (a wrong path returns 404).
- Convert and `/futures/data` endpoints are not served by the demo host; check the public ones against production.
- Reading an order right after creating it can return `-2013`; wait a moment and retry before treating it as a bug.
- Cancel the orders and close the positions a test opens.
- Do not place orders, transfer or withdraw on a production account unless the user explicitly asks.

## Do not

- Edit `dist/` or `deprecated/`.
- Bump the version, publish, commit or push unless asked. Releases are cut by the maintainers (`npm run publishPackage`).
- Remove or rename public methods; users depend on them. Deprecate by keeping the old name working.
