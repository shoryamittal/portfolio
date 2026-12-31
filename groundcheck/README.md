# GroundCheck Lab — selective evidence reliability

**A reproducible research prototype asking when an automated claim should be supported, challenged or left unanswered.** AI-assisted engineering and additional audit; synthetic data only. No LLM inference, production safety claim or external validation.

[Explore the interactive research dashboard](../public/groundcheck/index.html) · [Technical audit (PDF)](../public/groundcheck/GroundCheck-audit.pdf) · [Raw results (CSV)](audit/audit_summary.csv) · [Audit source and reproducibility](audit/README.md)

## Findings at a glance

| System | Accuracy | Decisive coverage | False supports / 216 | Support precision | Answerable recall |
|---|---:|---:|---:|---:|---:|
| Always unknown | 55.6% | 0.0% | 0 | — | 0.0% |
| First-record heuristic | 39.8% | 88.9% | 89 | 25.8% | 64.6% |
| TF-IDF + logistic regression | 63.4% | 50.0% | 34 | 40.4% | 42.7% |
| Calibrated abstention | 60.2% | 13.4% | 5 | 44.4% | 15.6% |
| Reference contract (oracle) | 100.0% | 44.4% | 0 | 100.0% | 100.0% |

**Interpretation.** Thresholding the learned classifier cut false supports from 34 to 5 at a substantial utility cost (50.0% to 13.4% coverage). Four of nine support predictions were correct. The always-unknown control demonstrates why a lower false-support rate cannot be interpreted alone.

**Robustness.** An additional AI-assisted reproducibility audit reproduced all published baseline metrics, tested five fresh same-generator seeds using the original fit and 0.60 threshold, and reversed input evidence order. One fresh seed exceeded the nominal 5% false-support target (13/216); 20/216 selective decisions changed with record reversal. 14 unit tests passed. The reference contract is a sanity check, not an independent learned competitor. The new audit is not claimed as prior independent applicant research.

## Reproduce

Python 3.12, scikit-learn (see `requirements.txt`). No API or network after installation. From repository root:

```sh
python -m pip install -r groundcheck/requirements.txt
python groundcheck/benchmark.py --report-js public/groundcheck/report.js
cd groundcheck && python -m unittest -v
```

Open `public/groundcheck/index.html` in a browser or serve `public/` with `python -m http.server 8080 --directory public`.

## Reproduce the additional audit

```sh
cd groundcheck/audit
python -m pip install -r requirements.txt
python audit.py
python -m unittest -v test_benchmark.py test_audit.py
```

Python 3.12.16 and scikit-learn 1.8.0 were used for the recorded audit. All outputs and original source blob IDs are in `audit/`.

## Design and methodology

- **1,080 synthetic cases, 120 fictional order entities.** Each entity has nine independently generated scenarios: support, refute, latest record supersedes older, stale data, wrong entity, untrusted note, equal-time conflict and no evidence. Labels follow explicit status rules, not an external LLM judge.
- **Group-disjoint splits:** 72 training, 24 calibration, 24 test entities (648/216/216 cases). Fixed seed. The candidate model sees input evidence only; external input IDs are opaque and scenario/label fields are excluded.
- **Baselines:** the naive heuristic chooses the first matching entity or first record. A real TF-IDF + multiclass logistic regression classifier learns on the training input (not oracle labels on the test set). A selective variant picks a confidence threshold exclusively on calibration, with a target of no more than 5% false-support rate, maximizing coverage. The explicit reference policy is an oracle-like regression check against the fixture contract, not a general ML model.
- **Measurements:** overall 3-class accuracy, decisive coverage, false-support rate over all cases, error rate among decisive outputs, confusion matrices and scenario slices. Every run produces JSON, CSV, held-out JSONL inputs and labels, and browser-readable results. The browser shows individual evidence records and why the reference policy abstained.
- **External candidates:** produce one JSON object per held-out input with `id` and `label` (`supported`, `refuted`, `unknown`), then `python groundcheck/benchmark.py --predictions candidate.jsonl`. Missing, unexpected, duplicate or invalid predictions are rejected. This interface can evaluate a real API/local LLM later; neither API calls nor LLM results are included here.

## What this does not prove

This is a controlled synthetic benchmark, not a deployment or real customer dataset. The contract is intentionally narrow, status values are categorical, and template structure repeats across groups; model performance does not generalize to free-form factual claims. The deterministic reference policy matches the fixture rules by design. The learned classifier may be wrong even with high confidence; abstention is a risk/utility trade-off rather than a safety guarantee. A follow-up should add independently authored natural-language records, audit annotation agreement and evaluate a real model with consented, non-sensitive data. No claims of personal authorship, live-model inference, external research acceptance, or real-world performance should be made without independent evidence.
