# Shorya Mittal

[Live portfolio on Render](https://shorya-mittal-portfolio.onrender.com/) · [One-page résumé](https://shorya-mittal-portfolio.onrender.com/Shorya-Mittal.pdf)

[GroundCheck Lab](groundcheck/README.md) is an AI-assisted, reproducible synthetic evidence reliability experiment with 1,080 cases and entity-disjoint splits. [Explore the research dashboard](public/groundcheck/index.html) and [technical audit](public/groundcheck/GroundCheck-audit.pdf). On 216 holdout cases, calibrated abstention reduced false supports from 34 to 5 versus the learned classifier while coverage fell from 50.0% to 13.4%; 15 of 96 answerable cases were correctly resolved. The additional AI-assisted audit exposes frozen-seed and record-order sensitivity, not real-world reliability or live-LLM performance.

[Relay](https://shorya-mittal-portfolio.onrender.com/#relay) is a React Native app for reviewing AI responses offline. [Try six cases in your browser](https://shorya-mittal-portfolio.onrender.com/relay/) or [inspect the mobile app, FastAPI service and tests](relay/). Browser sync is simulated. The mobile app uses SQLite and retries submissions with a stable review ID.

[ChangeLoop](public/changeloop/index.html) is a five-batch textile scheduling simulation: adjust the fixed arrival order and compare freshwater, cost and firm deadlines. It compares 480 simulated candidates; no plant savings are claimed.

Explore the [CinePulse comparison](https://shorya-mittal-portfolio.onrender.com/#analytics), [Sentinel incident replay](https://shorya-mittal-portfolio.onrender.com/#sentinel) and [technical documentation](https://shorya-mittal-portfolio.onrender.com/#documentation).

## Running locally

Run `npm run build` to check the static assets, project links, scripts and PDF. Then serve `public/` with a local HTTP server, for example `python3 -m http.server 8000 --directory public`. No environment variables are needed.

Render serves the public directory. The two PDF paths point to identical copies to preserve existing application links. The dashboard uses sample data in public/cinepulse/catalog.json. The incident replay uses seven recorded events, and the budget slider illustrates one rule from the lead scoring system.

The portfolio workflow runs Chromium checks at four viewport sizes. To run them locally, install Playwright with `python -m pip install playwright`, run `python -m playwright install chromium`, then run `python scripts/test-portfolio.py`.
