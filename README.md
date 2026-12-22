# Campaign Hub

A small MERN prototype for planning B2B marketing campaigns in one workspace. Teams can keep a local campaign plan and, when separately configured, create paused campaign shells in Meta and Google Ads and pull basic performance metrics. The purple–pink–orange accents are inspired by Instagram, with neutral surfaces for the workspace.

![Campaign overview with synthetic demo data](dashboard.png)

## What works

Local campaign create, list, edit and delete; name, objective, dates, currency, daily budget and local status; overview counts; server-side validation and error responses. Local statuses are labels only and do not control delivery on an ad platform.

The channel panel can explicitly request a paused Meta campaign shell or a paused Google Search campaign shell with a non-shared daily budget. It can request the last 30 days of impressions, clicks and spend for linked shells. Provider controls are disabled when the server is not configured. The screenshot uses a synthetic campaign and no provider credentials.

## Architecture

React and Vite in `client/` call a loopback Express API in `src/server.js`. Mongoose stores campaign records and provider links in MongoDB. `src/providers.js` isolates the Meta Marketing API and Google Ads REST adapters. `tests/` uses Vitest and Supertest. Credentials stay in server environment variables, not the browser.

## Run locally

Prerequisites: Node.js 22.12+ and a running MongoDB server. In the project directory:

```sh
npm ci
cp .env.example .env
npm start
```

In another terminal:

```sh
npx vite client --host 127.0.0.1
```

Open `http://127.0.0.1:5173`. The API listens at `127.0.0.1:3000`; MongoDB defaults to `mongodb://127.0.0.1:27017/campaign-hub`. The local CRUD demo works without provider credentials. Stop both processes with Ctrl-C when finished.

## Tests

Start MongoDB, then run `npm test`. The test URI defaults to a separate `campaign-hub-test` database and can be set with `TEST_MONGODB_URI`; use an isolated test database. Tests clean up only the records they create. The latest local run passed 8 tests across 2 files. They cover CRUD, validation, unconfigured providers, mocked paused-shell payloads and sync, explicit declarations, duplicate/ambiguous outcomes, invalid requests and currency mismatch. Provider HTTP is mocked with a default fail-closed fetch stub; no live provider test was performed. `npx vite build client` also passed.

## Provider configuration and scope

Provider calls are optional and unverified against live accounts. Configure only in a private `.env` on the server, never commit it. Meta needs `META_AD_ACCOUNT_ID` (digits) and `META_ACCESS_TOKEN`. Google needs `GOOGLE_ADS_CUSTOMER_ID` (digits), `GOOGLE_ADS_ACCESS_TOKEN` and `GOOGLE_ADS_DEVELOPER_TOKEN`; `GOOGLE_ADS_LOGIN_CUSTOMER_ID` is optional for a manager account. Approved API access, account permissions and provider prerequisites are required. Tokens must be obtained and refreshed outside this prototype; there is no OAuth connection flow.

Choose Meta special-ad categories and the Google EU political-advertising declaration accurately before requesting a shell. Google checks account currency against the local currency. A Google budget is a daily amount, not a total. No provider call is made by saving a local plan. A shell is paused and is not a serving ad: Meta still needs an ad set and creative; Google still needs an ad group, ad and criteria. The app does not activate, edit or delete remote campaigns. Editing or deleting a local record does not change or delete the remote one.

A timeout or other uncertain create result is recorded as unknown and blocks a blind retry. Check the provider account and reconcile manually before any retry; automated reconciliation and safe recovery are not implemented. Metrics are snapshots, not a cross-platform attribution system. Live API compatibility, billing, rate limits and error scenarios remain to be verified with suitable test accounts.

## Limitations and next steps

This is an unauthenticated single-user local demo, not a production service. Do not expose it to a network or use real customer data. It has no organizations, roles, OAuth/token refresh, durable queue, audit log, provider lifecycle management, creatives, targeting, offline channel workflows or cross-channel attribution. Production work would require security, multi-tenancy, reconciliation, monitoring and end-to-end provider sandbox testing.

## CodeZero usage

The CodeZero VS Code extension was connected through OpenRouter. Its assistance was reviewed rather than accepted blindly:

Architecture and UI planning: CodeZero streamed a phased MERN and provider-adapter proposal. The approach was independently checked against the assignment and official provider documentation; the implementation was limited to local CRUD and explicitly paused shells instead of implying fully runnable ads.

Backend planning and configuration: CodeZero produced a focused CRUD plan and edited `package.json` for ESM and scripts. The diff was reviewed and the scripts were run independently. Its subsequent file creation was blocked by a checkout mismatch; a shell workaround was rejected, and the backend was implemented separately.

Read-only review: CodeZero reviewed the server, provider adapter and tests and flagged network-mocking, error, locking and coverage risks. The source was checked independently; responses use generic provider errors and creation uses a conditional database update. A fail-closed fetch stub and additional invalid-request and currency-mismatch tests were added. These checks do not establish live API behavior or eliminate all concurrency risks.

## Demo

The screenshot above shows the locally running UI with synthetic data. There is no hosted demo link yet.