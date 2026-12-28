// @step
import { ApprovalTestKit } from 'hierarchical-approval/testing';

const { engine, clock } = ApprovalTestKit.create();
// engine: ApprovalEngine wired to MemoryAdapter + ManualClock, background polling off
// clock starts at 2025-01-01T00:00:00Z; advance it without real timers

await engine.defineTemplate({
  name: 'PO',
  documentType: 'purchase_order',
  levels: [
    { level: 1, name: 'Manager',  approvers: [{ type: 'user', userId: 'mgr' }], mode: 'any' },
    { level: 2, name: 'Director', approvers: [{ type: 'user', userId: 'dir' }], mode: 'any' },
  ],
  slaDeadlineDays: 2,
});

// Drive every level in one call — no manual event wiring, no real I/O.
const { id } = await engine.submit({
  templateName: 'PO',
  documentId: 'po-1',
  documentType: 'purchase_order',
  submittedBy: 'alice',
  data: { amount: 5_000 },
});
const approved = await ApprovalTestKit.fullyApprove(engine, id, { 1: 'mgr', 2: 'dir' });
// approved.status === 'approved'

// Cross a deadline without waiting: advance the clock, then trigger one
// inspection pass via the engine's internal scheduler (see README for details).
clock.advanceDays(3);  // past the 2-day SLA

await engine.shutdown();
