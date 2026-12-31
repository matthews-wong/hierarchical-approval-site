// Type-checked samples for the authorization and middleware guide sections.

declare function fetchRoles(actorId: string, tenantId: string): Promise<readonly string[]>;

// @step
import type { IAuthorizationPolicy, AuthorizationContext } from 'hierarchical-approval';
import { ApprovalEngine } from 'hierarchical-approval';
import { MemoryAdapter } from 'hierarchical-approval/adapters/memory';

// Block approvals on the CFO level unless the actor holds the 'exec' role.
class ExecRequiredPolicy implements IAuthorizationPolicy {
  private readonly roles: Map<string, readonly string[]>;
  constructor(roles: Map<string, readonly string[]>) {
    this.roles = roles;
  }
  authorize(ctx: AuthorizationContext): string | undefined {
    if (ctx.operation !== 'approve') return undefined;
    const actorRoles = this.roles.get(ctx.actorId) ?? [];
    if (ctx.level?.name === 'CFO' && !actorRoles.includes('exec')) {
      return `${ctx.actorId} must hold the 'exec' role to approve the CFO level`;
    }
    return undefined;
  }
}

const userRoles = new Map<string, readonly string[]>([
  ['cfo_carol', ['exec', 'finance']],
  ['finance_bob', ['finance']],
]);

const engine = new ApprovalEngine({
  adapter: new MemoryAdapter(),
  authorizationPolicy: new ExecRequiredPolicy(userRoles),
});

// @step
import {
  RbacAuthorizationPolicy,
  CompositeAuthorizationPolicy,
} from 'hierarchical-approval/plugins/resilience';

const rbac = new RbacAuthorizationPolicy({
  defaultMode: 'deny',           // deny anything not listed
  rules: {
    submit:   'allow-all',       // anyone may submit
    approve:  { roles: ['approver', 'finance', 'exec'] },
    override: { roles: ['exec'], match: 'all' },
  },
  roleProvider: (actorId, tenantId) => fetchRoles(actorId, tenantId),
});

// Combine with AND: actor must pass both.
const composite = new CompositeAuthorizationPolicy({
  policies: [rbac, new ExecRequiredPolicy(userRoles)],
  mode: 'and',
});

const engineWithRbac = new ApprovalEngine({
  adapter: new MemoryAdapter(),
  authorizationPolicy: composite,
});

// @step
import {
  RateLimitMiddleware,
  LoggingMiddleware,
} from 'hierarchical-approval/plugins/resilience';
import { noopLogger } from 'hierarchical-approval';

const engineWithMiddleware = new ApprovalEngine({
  adapter: new MemoryAdapter(),
  middleware: [
    new LoggingMiddleware({ logger: noopLogger }),  // swap for your logger in production
    new RateLimitMiddleware({
      capacity: 20,              // burst: 20 tokens
      refillTokensPerSecond: 5,  // refill at 5 ops/s per actor+operation pair
    }),
  ],
});

// Suppress unused-variable warnings — the samples are for documentation.
void engine;
void engineWithRbac;
void engineWithMiddleware;
