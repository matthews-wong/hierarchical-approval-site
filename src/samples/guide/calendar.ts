import { ApprovalEngine, businessHoursCalendar, weekendCalendar } from 'hierarchical-approval';
import type { IStorageAdapter } from 'hierarchical-approval';

declare const adapter: IStorageAdapter;

// @step
// businessHoursCalendar counts only minutes inside the work window.
// Friday 16:00 + 4 working hours -> Monday 12:00.
const engine = new ApprovalEngine({
  adapter,
  calendar: businessHoursCalendar({
    workdayStartHour: 9,  // defaults to 9
    workdayEndHour: 17,   // defaults to 17
    holidays: [],         // Date objects to treat as non-working days
  }),
  // For day-level skipping only (no hour granularity), use weekendCalendar:
  // calendar: weekendCalendar({ holidays: [] }),
});

await engine.defineTemplate({
  name: 'Invoice Approval',
  documentType: 'invoice',
  // slaDeadlineHours measures the whole-workflow SLA in working hours.
  // Mutually exclusive with slaDeadlineDays.
  slaDeadlineHours: 16,
  levels: [
    {
      level: 1,
      name: 'Finance',
      approvers: [{ type: 'role', role: 'finance' }],
      mode: 'any',
      // escalationAfterHours is mutually exclusive with escalationAfterDays.
      escalationAfterHours: 4,
    },
  ],
  escalationSteps: [
    { afterHours: 4, escalateTo: { type: 'user', userId: 'finance_lead' } },
    { afterHours: 8, escalateTo: { type: 'role', role: 'exec' } },
  ],
});

// Stop the engine's built-in escalation poller on process exit.
process.on('SIGTERM', async () => {
  await engine.shutdown();
  process.exit(0);
});
