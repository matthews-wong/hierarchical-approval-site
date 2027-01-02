import type { ApprovalStatistics, HealthResult, CanApproveResult, ApproverWorkload, TransferResult, ValidationResult, PurgeResult } from 'hierarchical-approval';
import type { ApprovalTemplateConfig } from 'hierarchical-approval';

declare const engine: import('hierarchical-approval').ApprovalEngine;
declare const instanceId: string;
declare const templateConfig: ApprovalTemplateConfig;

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

// Who is holding up approvals, sorted busiest-queue first.
// Reads every pending instance — a reporting call, not a hot-path operation.
const workload: ApproverWorkload[] = await engine.getWorkload({ documentType: 'invoice' });
for (const row of workload) {
  console.log(`${row.approverId}: ${row.pending} open (${row.overdue} overdue)`);
}

// Move one approver's queue to another — a bulk reassign with per-failure reporting.
// dryRun: true previews what would move without writing anything.
const result: TransferResult = await engine.transferApprovals({
  fromApprover: 'alice',
  toApprover: 'bob',
  transferredBy: 'hr-admin',
  reason: 'Alice departed',
  dryRun: false,
  limit: 200,
});
console.log(`Moved ${result.transferred.length} levels, ${result.failed.length} failed`);

// Validate a template config without persisting it — synchronous, never throws.
// Use it to surface field-level errors before calling defineTemplate().
const validation: ValidationResult = engine.validateTemplate(templateConfig);
if (!validation.valid) {
  for (const err of validation.errors) console.error(`${err.field}: ${err.message}`);
}

// Purge finished approvals older than a retention window.
// Only terminal statuses (approved, rejected, cancelled, expired) are accepted.
// The adapter must implement the optional deleteInstance — MemoryAdapter does,
// PostgresAdapter does; a custom adapter without it throws.
const purged: PurgeResult = await engine.purgeInstances({
  olderThan: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), // 1 year
  statuses: ['approved', 'rejected'],
  dryRun: true, // preview before committing
});
console.log(`Would remove ${purged.purged.length} instances (dryRun=${purged.dryRun})`);
