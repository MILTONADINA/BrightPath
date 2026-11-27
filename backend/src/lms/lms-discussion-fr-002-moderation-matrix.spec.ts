import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { LMS_DISCUSSION_CAPABILITIES } from '../common/capabilities/lms-discussion.capabilities';
import { LmsDiscussionCapabilityGuard } from './lms-discussion-capability.guard';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import {
  assertLmsSafeText,
  lmsPageSize,
} from './lms-discussion-unlocking.helper';
import {
  MemoryDb,
  MemoryPort,
  SCHOOL,
  TENANT,
  actorOf,
  uuid,
} from './lms-discussion.spec-helper';

function context(user: unknown, capability?: string) {
  const req: Record<string, unknown> = { user };
  const handler = () => undefined;
  if (capability)
    Reflect.defineMetadata('lmsDiscussionCapability', capability, handler);
  return {
    req,
    ctx: {
      getHandler: () => handler,
      getClass: () => class {},
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext,
  };
}

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-002 / US-67.3 authoritative moderation (BP-BLUEPRINT-0661-AC-001)', () => {
  it('US-67.3 the direct API withholds a quarantined reply whatever the browser does (SC-004)', async () => {
    const db = new MemoryDb();
    const port = new MemoryPort();
    const author = uuid();
    const moderator = uuid();
    const reader = uuid();
    port.audience = new Set([author, moderator, reader]);
    const topic = port.seed(moderator);
    const reply = port.seed(author, topic);
    await new LmsDiscussionModerationService(db.engine(), port).quarantine(
      actorOf(moderator),
      reply,
      {
        intent_id: uuid(),
        base_version: 1,
        reason: 'abuse',
      },
    );
    const page = await new LmsDiscussionReadService(
      db.engine(),
      new LmsDiscussionCapabilityService(),
      port,
    ).thread(actorOf(reader), topic, {});
    const served = page.items.find((i) => i.id === reply);
    expect(served).toMatchObject({
      state: 'quarantined',
      body: null,
      pinned: false,
    });
    expect(JSON.stringify(page)).not.toContain('"text","state":"quarantined"');
  });

  it('FR-002 no role label or teacher title grants a capability: without a grant every route is refused', async () => {
    const guard = new LmsDiscussionCapabilityGuard(
      new Reflector(),
      new LmsDiscussionCapabilityService(),
    );
    expect(Array.from(LMS_DISCUSSION_CAPABILITIES).length).toBeGreaterThan(0);
    for (const capability of LMS_DISCUSSION_CAPABILITIES) {
      const { ctx } = context(
        { sub: uuid(), tenant_id: TENANT, role: 'teacher' },
        capability,
      );
      await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    }
  });

  it('FR-002 a granted capability scopes the request to exactly the schools that hold it', async () => {
    const service = {
      organizationsWith: jest.fn().mockResolvedValue([SCHOOL]),
      has: jest.fn(),
    };
    const guard = new LmsDiscussionCapabilityGuard(
      new Reflector(),
      service as unknown as LmsDiscussionCapabilityService,
    );
    const { ctx, req } = context(
      { sub: uuid(), tenant_id: TENANT },
      'lms.discussion.report',
    );
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL],
    });
    const undeclared = context({ sub: uuid(), tenant_id: TENANT });
    await expect(guard.canActivate(undeclared.ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('FR-002 server-side text and page bounds', () => {
    expect(assertLmsSafeText('plain answer with https://example.org')).toBe(
      'plain answer with https://example.org',
    );
    expect(() =>
      assertLmsSafeText(
        Array.from({ length: 21 }, (_, i) => `https://e.org/${i}`).join(' '),
      ),
    ).toThrow();
    expect(lmsPageSize(undefined)).toBe(25);
    expect(lmsPageSize(1000)).toBe(100);
  });
});
