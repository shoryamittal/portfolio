# Relay · Mobile review lab

A practice app for people who evaluate AI responses. Read a source record, decide whether the claim is supported, incorrect or impossible to verify, then compare your decision with the reference. Six synthetic cases cover customer support, forecasting, inventory and data quality.

**[Open the browser practice demo](https://shorya-mittal-portfolio.onrender.com/relay/)** · [React Native screen](App.tsx) · [Review queue](core.ts) · [API](api/server.py) · [Tests](tests/)

### Try the failure case

1. Pause sync and submit two reviews. Each decision is saved locally before a network request can start.
2. Close and reopen the app. The queue still contains both decisions. Resume sync and watch it drain.
3. Finish the six reviews. Open any result to inspect the reasoning. A new session is allowed only after every receipt is acknowledged.

The browser companion uses the same TypeScript review logic with local storage and simulated receipts. It is a separate HTML interface. Open `../public/relay/index.html` locally for a standalone demo. The React Native app uses SQLite on the device and supports a real API.

## Mobile quick start

Use Node 24 and the Android Studio or Xcode simulator toolchain. From this folder run:

```sh
npm install
npm run check
npm run android
# Or, on macOS with Xcode
npm run ios
```

This is an Expo SDK 54 project. Use a compatible Expo client or build a development app with `npx expo run:android` or `npx expo run:ios`. With no environment variables the app uses simulated receipts. To connect a local API, start it in another terminal:

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r api/requirements.txt
python -m uvicorn api.server:app --host 127.0.0.1 --port 8000
```

Set `EXPO_PUBLIC_RELAY_API=http://127.0.0.1:8000` for an iOS simulator or `http://10.0.2.2:8000` for the standard Android emulator in `.env.local`, then restart Expo. Use a trusted HTTPS endpoint if the development runtime blocks cleartext connections. The configured URL is public. Never include secrets. Local demo and API sessions use separate storage keys.

## How the queue handles a lost response

Each decision has a stable ID derived from a session UUID and task ID. The client serializes delivery and checks the returned ID, task and choice before recording success. An eight-second timeout keeps a slow call from blocking the queue indefinitely. An interrupted send stays pending for manual retry, foregrounding or restart.

| Situation | Behavior |
| --- | --- |
| Duplicate tap | Reject a task that is no longer current. |
| Server commits, response is lost | Retry with the same ID. SQLite returns the original decision without a second insert. |
| Same ID, different answer | Return HTTP 409. Keep the local entry for review. |
| New review during sync | Merge the receipt into the latest queue, preserving later decisions. |
| Storage write fails | Keep the prior local state. Do not send an unsaved review. |

`POST /reviews` accepts only an ID, task and decision. It returns 201 on creation or 200 on an identical replay. `GET /health` checks database access. No real user data or AI provider is required.

## Reproduction

Run `python verify.py` on Linux or macOS with Python 3.12, the API dependencies and Node 24. It starts an isolated loopback API and a temporary SQLite database. Ten queue tests and five integration tests cover all six cases, concurrent submissions and recovery from interrupted sync. The final assertion checks the number of unique rows. `npm test` alone runs the queue tests and skips network cases.

Run `npm run demo` after changing the core or the browser template. To test the web flow at four viewport sizes, install Playwright for Python, run `python -m playwright install chromium` and then `python tests/browser.py`. Use `npm run bundle` to export iOS and Android JavaScript bundles. Exporting bundles does not produce signed store releases.

## Scope

AI-assisted portfolio prototype with fictional records and a local reference rubric. Designed for one active client and a private development API. The service has no user authentication. Keep it on a trusted machine. Before deployment, add account-scoped authorization, authenticated transport, retention controls, release signing and physical-device testing. No affiliation with a hiring platform.
