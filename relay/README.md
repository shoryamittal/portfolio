# Relay · Offline AI review

[Practice in the browser](https://shorya-mittal-portfolio.onrender.com/relay/) · [Verification runs](https://github.com/shoryamittal/portfolio/actions/workflows/relay.yml) · [Android practice builds](https://github.com/shoryamittal/portfolio/actions/workflows/relay-android.yml) · [Release runbook](RELEASE.md)

Decide whether an AI response matches a source record. Six synthetic tasks cover delivery, financial calculations, missing evidence, inventory and forecast leakage. Each answer has a reference explanation. These examples are for practice, never for scoring real applicants.

**Try a dropped connection.** Pause sync, submit two reviews and reload. Both remain queued. Resume to drain the queue. On modern browsers Relay acquires an exclusive Web Lock so a stale second tab cannot overwrite the saved queue. Close the first tab to continue in the second. Browsers without Web Locks use per-tab session storage (reload-safe, not shared between tabs or retained after closing). The browser and the unconfigured native build simulate acknowledgments locally. Only a configured native client connects to FastAPI. The demo has no production data.

## Engineering decisions

- [React Native UI](App.tsx) persists each decision in an on-device SQLite queue before transmission. Foregrounding the app, reconnecting, a 30-second foreground retry and a manual action can restart delivery. [The ledger](core.ts) serializes requests and verifies the echoed ID, task and verdict before marking a decision sent. A reset is blocked until all receipts arrive. A permanent authentication or receipt failure stops background retry until a deliberate retry or new sign-in. Sign-out suspends the ledger before removing the access key; no new request starts while credentials are being cleared.
- [Session management](session.ts) validates an HTTPS workspace, keeps the expiring key in Expo SecureStore and partitions the local queue by origin and pseudonymous reviewer. A replacement key for the same reviewer can recover pending work. Sign-out removes local credentials. Server revocation is a separate operator action. Only use synthetic data on a personal device.
- [FastAPI](api/server.py) validates requests. A PostgreSQL primary key on reviewer and review ID deduplicates retries. An exact replay returns 200, a new review 201, a conflicting decision 409. A key rotation invalidates the old key. The database stores a fingerprint of the randomly generated key. No credential is embedded in the app. Authenticated submission requests reject redirects.
- API logs contain timings, request IDs, route templates and status codes. [Optional Sentry integration](monitoring.ts) instruments crashes and sampled sync spans. No DSN means no reporting. [AWS SAM](infra/template.yaml) describes API Gateway, Lambda, CloudWatch alarms and access to an existing private RDS Proxy and Secrets Manager secret.

## Retry benchmark

Run `python load_check.py` with RELAY_TEST_POSTGRES set to a disposable PostgreSQL service. Sixteen workers submit 400 HTTP requests to an isolated loopback API. Four synthetic reviewers each send 25 reviews four times. The test requires 100 new records, 300 successful replays and exactly 25 rows per reviewer, even though they reuse the same IDs. It validates every receipt. The script reports local latency, which does not predict production throughput.

## Development

Use Node 24, npm, Python 3.12 and a fresh virtual environment. Run commands from this directory.

```sh
npm ci
npm run check
python -m pip install -r api/requirements.txt
python verify.py
npm run bundle
```

Run the same tests with **a disposable PostgreSQL database** by setting RELAY_TEST_POSTGRES to its connection string. The test harness creates and drops a unique schema. Do not point tests at production. With no test URL the harness uses a temporary SQLite database. The GitHub workflow checks both engines. Run the two additional Lambda adapter tests with boto3 installed and `python -m unittest discover -s tests`.

For the browser build run `npm run demo` followed by `python -m http.server 8000 --directory ../public`. Open /relay/. The browser test uses Playwright and Chromium. Run `python tests/browser.py` after installing them.

For native practice, leave EXPO_PUBLIC_RELAY_API unset. Use `npm run android` or `npm run ios` with Android Studio or Xcode installed. The CLI adapter in scripts/expo-tar.cjs maps the pinned Expo CLI's template extraction to tar 8's input API. Revisit it before upgrading Expo. Native projects are generated from config.

## Connect a workspace

Set DATABASE_URL to a PostgreSQL connection string in a private shell. For local development only, instead set RELAY_DB to an explicit SQLite file path. Run:

```sh
python -m api.manage migrate
python -m api.manage issue reviewer01 --days 30
python -m uvicorn api.server:app --host 127.0.0.1 --no-access-log
```

Deliver the printed access key privately. Never post keys to GitHub or capture the issue command in shared logs. Put the API behind TLS and rate limits. Set EXPO_PUBLIC_RELAY_API to the HTTPS base URL and rebuild the client. That URL is public configuration. Never put a token or database URL in EXPO_PUBLIC variables.

The old anonymous reviews table and v1 API queue are deliberately not assigned to new identities. Before upgrading an old test client, drain its queue against the old service. Keep a backup for manual reconciliation. Demo-mode sessions retain their original key.

## Operations

Use `python -m api.manage stats` for aggregate counts of reviewers with saved submissions and stored reviews. These counts are cumulative, not active-user or retention metrics. Reissue a key under the same ID to rotate it, or use `python -m api.manage revoke reviewer01`. Use `python -m api.manage erase reviewer01 --confirm` only for an authorized erasure. It deletes that reviewer's server rows and key. Clear local app data separately and never reuse erased IDs.

A 401 requires a fresh key. A 409 requires operator reconciliation before retry. Never discard the local queue to silence an error. GET /health reports process liveness. GET /ready checks connectivity and schema readiness. Check correlation IDs in the server logs, never raw review payloads.
