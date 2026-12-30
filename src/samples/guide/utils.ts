import type { ApprovalStatistics, HealthResult, CanApproveResult } from 'hierarchical-approval';

declare const engine: import('hierarchical-approval').ApprovalEngine;
declare const instanceId: string;

// @step
// Check eligibility without throwing — always returns a structured result.
const check: CanApproveResult = await engine.canApprove(instanceId, 'mgr-1');
if (!check.eligible) {
  // check.reason: 'not_an_approver' | 'already_acted' | 'self_approval' | 'wrong_status' | 'delegated_away'
  console.log(check.reason);
}

// Aggregate stats for dashboards. Scope with documentType, submittedBy or fromDate/toDate.
// 'status' is not a valid filter here — every status is counted.
const stats: ApprovalStatistics = await engine.getStatistics({ documentType: 'invoice' });
console.log(`${stats.total} total, ${stats.byStatus.pending} pending`);
console.log(`Approval rate: ${(stats.approvalRate * 100).toFixed(1)}%`);
// Time-to-decision in ms, for approved/rejected/cancelled only (expired excluded):
console.log(`Median: ${(stats.cycleTime.p50Ms / 60_000).toFixed(1)} min`);
console.log(`p95: ${stats.cycleTime.p95Ms}ms over ${stats.cycleTime.count} completed`);
// Same breakdown per template name (only templates with matches are included):
for (const [name, timing] of Object.entries(stats.cycleTimeByTemplate)) {
  console.log(name, timing.averageMs);
}

// Liveness check — 'healthy', 'degraded' (overdue > 0) or 'unhealthy' (adapter error).
const health: HealthResult = await engine.healthCheck();
if (health.status !== 'healthy') {
  console.error(`Adapter: ${health.adapter}, overdue: ${health.overdueCount}`);
}
