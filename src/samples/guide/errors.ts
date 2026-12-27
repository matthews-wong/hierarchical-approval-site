import { ApprovalError } from 'hierarchical-approval';
import { InMemorySchedulerAdapter, SCHEDULER_SHUTDOWN_CODE } from 'hierarchical-approval/plugins/scheduler';

// Stand-ins for the variables the snippet assumes; not shown on the page.
declare const engine: import('hierarchical-approval').ApprovalEngine;
declare const instanceId: string;
declare const approverId: string;
declare const res: { status(n: number): { json(v: unknown): void } };
declare const scheduler: InMemorySchedulerAdapter;
declare const runAt: Date;
declare const job: () => Promise<void>;

// @step
// Every engine method throws on failure; it never returns a falsy result.
// All errors extend ApprovalError and carry a stable .code string,
// .toHttpStatus() to map it to an HTTP status, and .toJSON() for the wire shape.
try {
  await engine.approve(instanceId, { approverId });
} catch (err) {
  if (err instanceof ApprovalError) {
    res.status(err.toHttpStatus()).json(err.toJSON());
    // err.toJSON() → { code: string, message: string, name: string }
  }
}

// SCHEDULER_SHUTDOWN_CODE lets you match the error code thrown by scheduleAt()
// after shutdown() without hard-coding the string "SCHEDULER_SHUTDOWN".
try {
  await scheduler.scheduleAt(instanceId, runAt, job);
} catch (err) {
  if (err instanceof ApprovalError && err.code === SCHEDULER_SHUTDOWN_CODE) {
    res.status(503).json({ error: 'service_restarting' });
  }
}
