// Catalogue figures are illustrative, not observed streaming performance.
// Compute all-in investment rather than dividing profit by content-only cost.
function assessDemoTitle(title) {
  const investment = title.total_content_cost + title.marketing_spend;
  const profit = title.total_revenue - investment;
  const roi = investment > 0 ? profit / investment : null;
  // A deliberately small, transparent demo heuristic, not the full SQL engine.
  const completion = title.average_completion_rate;
  let decision = 'MONITOR';
  if (roi !== null) {
    if (roi >= 1.5 && completion >= 70) decision = 'EXPAND';
    else if (roi >= 0.5 && completion >= 70) decision = 'RENEW';
    else if (roi < 0) decision = completion < 50 ? 'EXIT_OR_RENEGOTIATE' : 'COST_REVIEW';
  }
  const memo = roi === null
    ? 'Investment unavailable; no ROI-based action.'
    : 'Illustrative rule: ' + (roi * 100).toFixed(1) + '% all-in ROI and ' +
      completion + '% completion. Scenario: ' + decision.replaceAll('_', ' ').toLowerCase() + '.';
  return {...title, total_investment: investment, contribution_profit: profit,
    content_roi: roi, decision, ai_recommendation: memo};
}
function formatRoi(roi, digits = 1) {
  return roi === null || !Number.isFinite(roi) ? '—' : (roi * 100).toFixed(digits) + '%';
}
