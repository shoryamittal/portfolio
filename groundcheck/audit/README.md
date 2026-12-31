# GroundCheck — reproducibility and robustness audit

**AI-assisted application-preparation audit of an existing publicly accessible repository.** New audit code and analysis are not claimed as prior independent applicant work. No LLM inference, human annotators, real customers, expert validation, or deployed safety guarantees. Original benchmark code is reproduced unchanged from the listed repository blobs; the embedded website report was retrieved and its exact metrics/calibration summary copied to published_summary.json. The source manifest records URLs and blob identities.

## Reproduce

Python 3.12.16 / scikit-learn 1.8.0 used for these observed results.

```bash
python -m pip install -r requirements.txt
python audit.py
python -m unittest -v test_benchmark.py test_audit.py
```

The original train/calibration/test counts are 648/216/216 cases over 72/24/24 disjoint entity groups, respectively (9 scenarios per group). The script verifies the original threshold and all four published metric records exactly, then adds a never-answer control and complete conditional metrics, including precision among supported predictions, precision among all decisive predictions, correct answerable recall, answerable coverage, unknown false assertion rate, false support and false refute counts. A zero denominator is undefined, rather than falsely reported as perfect precision. Full per-threshold calibration and original-test sweeps are recorded; the test sweep is descriptive, never used to choose a threshold.

The original fitted training model and original calibration-selected threshold are held fixed while the deterministic generator produces fresh seeds 174–178. Each fresh seed contributes 216 test cases over the same 24 fictional IDs; the IDs are normalized away during rendering. These are repeated simulations from the same generator and same scenario family, not independent real populations, unseen domains, genuine OOD, or a new claim of statistical generality. No model or threshold is tuned on these runs. Report per-seed results and range, not pooled independent confidence intervals.

The record-order probe reverses the records in each original held-out case without changing its evidence values, IDs, timestamps, or labels. Contract reference labels remain unchanged and the model is not retrained or recalibrated. This probes one specific semantically invariant ordering transformation; it is not a general adversarial robustness evaluation.

## Results

All eight upstream tests and six add-on unit tests passed (14 total). The four published metrics exactly reproduce. The original selective model answered 29/216, with 15/29 decisive precision, 4/9 support precision and 15/96 correct answerable recall. Its 5/216 false-support rate (2.31%) omits abstentions from the numerator but not denominator, so compare it with the always-unknown control: 120/216 correct (55.56%), zero coverage, zero false support, undefined conditional precision. The calibration constraint is empirical and covers false support only, not false refute. On frozen fresh seed 174, 13/216 false supports exceed the nominal 5% calibration target. Reversing the evidence list changes 20/216 selective labels despite identical aggregate accuracy. That makes support precision/decisive precision and correct answerable recall essential complements to false-support/all.

A defensible next study would use independent expert-written labels, actual evidence-rich artifacts, new source and task families, documented real-model evaluations and held-out ablations. The contract reference policy is a deterministic sanity check against its own generated rules, not evidence of learned prediction or external validation.

## Files

- GroundCheck-audit.pdf: one-page evidence summary.
- benchmark.py / test_benchmark.py / requirements.txt: exact public-source snapshot.
- source_manifest.json / published_summary.json: provenance and embedded report summary.
- audit.py / test_audit.py: newly added AI-assisted metrics, frozen-seed sensitivity and record-order probe.
- audit_results.json / audit_summary.csv / audit-output.txt / tests-output.txt: executed results and logs.
