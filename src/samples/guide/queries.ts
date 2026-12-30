import type { AuditEntry } from 'hierarchical-approval';

declare const engine: import('hierarchical-approval').ApprovalEngine;
declare const instanceId: string;

// @step
// Pending work for a specific approver — always paginate in production.
const { items: pending, total: pendingTotal } = await engine.getPendingFor('mgr-1', { limit: 20, offset: 0 });
console.log(`${pendingTotal} waiting; showing ${pending.length}`);

// Filter by status, document type, submitter, template or date range.
const { items: invoices, total } = await engine.queryInstances(
  { status: 'pending', documentType: 'invoice', fromDate: new Date('2025-01-01') },
  { limit: 50, offset: 0 },
);
console.log(`${total} pending invoices; page has ${invoices.length}`);

// Cursor pagination — stable across concurrent writes.
// Both MemoryAdapter and PostgresAdapter implement getInstancesByCursor().
let cursor: string | undefined;
do {
  const page = await engine.queryInstancesByCursor({ status: 'pending' }, { limit: 100, cursor });
  console.log(page.items.length, page.hasMore);
  cursor = page.nextCursor;
} while (cursor);

// Full immutable audit trail for one instance.
const entries: AuditEntry[] = await engine.getHistory(instanceId);
// entries[n]: { action, actorId, level, timestamp, comment?, reason? }
console.log(entries.length);

// Active approver ids right now — [] when the instance is not pending.
const approverIds: string[] = await engine.getCurrentApprovers(instanceId);
console.log(approverIds);
