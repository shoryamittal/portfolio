# GroundCheck Lab — evidence reliability and selective prediction

An AI-assisted engineering prototype for a simple but consequential problem: a claim is not established just because some record appears to match. This offline experiment is an extension of the portfolio's Relay review story: Relay gives a human reviewer an offline queue; GroundCheck tests automated decisions against a specified evidence contract.

## Reproduce

Python 3.12, scikit-learn (see `requirements.txt`). No API or network after installation. From repository root:

```sh
python -m pip install -r groundcheck/requirements.txt
python groundcheck/benchmark.py --report-js public/groundcheck/report.js
cd groundcheck && python -m unittest -v
```

Open `public/groundcheck/index.html` in a browser or serve `public/` with `python -m http.server 8080 --directory public`.

## Design and methodology

- **1,080 synthetic cases, 120 fictional order entities.** Each entity has nine independently generated scenarios: support, refute, latest record supersedes older, stale data, wrong entity, untrusted note, equal-time conflict and no evidence. Labels follow explicit status rules, not an external LLM judge.
- **Group-disjoint splits:** 72 training, 24 calibration, 24 test entities (648/216/216 cases). Fixed seed. The candidate model sees input evidence only; external input IDs are opaque and scenario/label fields are excluded.
- **Baselines:** the naive heuristic chooses the first matching entity or first record. A real TF-IDF + multiclass logistic regression classifier learns on the training input (not oracle labels on the test set). A selective variant picks a confidence threshold exclusively on calibration, with a target of no more than 5% false-support rate, maximizing coverage. The explicit reference policy is an oracle-like regression check against the fixture contract, not a general ML model.
- **Measurements:** overall 3-class accuracy, decisive coverage, false-support rate over all cases, error rate among decisive outputs, confusion matrices and scenario slices. Every run produces JSON, CSV, held-out JSONL inputs and labels, and browser-readable results. The browser shows individual evidence records and why the reference policy abstained.
- **External candidates:** produce one JSON object per held-out input with `id` and `label` (`supported`, `refuted`, `unknown`), then `python groundcheck/benchmark.py --predictions candidate.jsonl`. Missing, unexpected, duplicate or invalid predictions are rejected. This interface can evaluate a real API/local LLM later; neither API calls nor LLM results are included here.

## What this does not prove

This is a controlled synthetic benchmark, not a deployment or real customer dataset. The contract is intentionally narrow, status values are categorical, and template structure repeats across groups; model performance does not generalize to free-form factual claims. The deterministic reference policy matches the fixture rules by design. The learned classifier may be wrong even with high confidence; abstention is a risk/utility trade-off rather than a safety guarantee. A follow-up should add independently authored natural-language records, audit annotation agreement and evaluate a real model with consented, non-sensitive data. No claims of personal authorship, live-model inference, external research acceptance, or real-world performance should be made without independent evidence.
