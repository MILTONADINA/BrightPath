import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { ModuleRef } from '@nestjs/core';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import {
  ids,
  lifecycleDatabase,
} from '../university-lifecycles-http.spec-helper';
import { universityAuthorizationContext } from '../university-authorization-context.helper';
import { universityTestRequest } from '../university-test-context.spec-helper';
import { UniversityResearchDecisionsController } from '../university-research-decisions.controller';
import { ResearchGovernanceAvailabilityService } from './research-governance-availability.service';

const KINDS = [
  {
    kind: 'panel',
    family: 'university.research_panels',
    handler: 'appoint',
    code: 'RESEARCH_PANEL_LIFECYCLE_NOT_AVAILABLE',
  },
  {
    kind: 'capability',
    family: 'university.research_capabilities',
    handler: 'issue',
    code: 'RESEARCH_CAPABILITY_LIFECYCLE_NOT_AVAILABLE',
  },
] as const;

/** The catalogue id of a decision handler, read from its own decorators. */
function bindingOf(handler: 'appoint' | 'issue') {
  const target = UniversityResearchDecisionsController.prototype[handler];
  const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, target)];
  const base = Reflect.getMetadata(
    PATH_METADATA,
    UniversityResearchDecisionsController,
  );
  const path = Reflect.getMetadata(PATH_METADATA, target);
  return `backend:${method} /api/v1/${base}/${path}`;
}

function fixture(release: { admitted?: string[]; disabled?: boolean } = {}) {
  const db = lifecycleDatabase();
  const gate = {
    admitsBeyondBaseline: jest.fn(async (id: string) =>
      (release.admitted ?? []).includes(id),
    ),
  };
  const disable = {
    isDisabled: jest.fn(async () => release.disabled ?? false),
  };
  const moduleRef = {
    get: (token: unknown) => {
      if (token === ReleaseAuthorityGate) return gate;
      if (token === ReleaseDisableStateService) return disable;
      throw new Error('unexpected provider');
    },
  } as ModuleRef;
  const service = new ResearchGovernanceAvailabilityService(
    db.prisma,
    moduleRef,
  );
  return { db, gate, service };
}

function context(tenant = ids.tenant, school = ids.school) {
  return universityAuthorizationContext(
    universityTestRequest(tenant, ids.publisher, 'admin', school),
  );
}

describe.each(KINDS)(
  'J016/J017 $kind issuing availability',
  ({ kind, family, handler, code }) => {
    const ask = (f: ReturnType<typeof fixture>, who = context()) =>
      kind === 'panel'
        ? f.service.panelAvailability(who, ids.school)
        : f.service.capabilityAvailability(who, ids.school);
    const require = (f: ReturnType<typeof fixture>) =>
      kind === 'panel'
        ? f.service.requirePanelLifecycle(context(), ids.school)
        : f.service.requireCapabilityLifecycle(context(), ids.school);
    const admitted = () => ({ admitted: [bindingOf(handler)] });

    it('is available when the person is a named approver and the release admits the route', async () => {
      const f = fixture(admitted());
      f.db.nominate(family);
      await expect(ask(f)).resolves.toEqual({ status: 'available' });
      await expect(require(f)).resolves.toBeUndefined();
      expect(f.gate.admitsBeyondBaseline).toHaveBeenCalledWith(
        bindingOf(handler),
        undefined,
      );
    });

    it('is not available when the release does not admit the route', async () => {
      const f = fixture();
      f.db.nominate(family);
      const answer = {
        status: 'not_available',
        code,
        message: expect.any(String),
      };
      await expect(ask(f)).resolves.toEqual(answer);
      await expect(require(f)).rejects.toMatchObject({
        status: 503,
        response: answer,
      });
    });

    it('answers the release refusal when both the release and the approver refuse', async () => {
      await expect(ask(fixture())).resolves.toMatchObject({
        status: 'not_available',
        code,
      });
    });

    it('is not available while the release is disabled in an emergency', async () => {
      const f = fixture({ ...admitted(), disabled: true });
      f.db.nominate(family);
      await expect(ask(f)).resolves.toMatchObject({ code });
    });

    it('asks for an approver to be named when the school has none', async () => {
      const f = fixture(admitted());
      await expect(ask(f)).resolves.toEqual({
        status: 'not_available',
        code: 'APPROVER_NOT_NAMED_YET',
        message: 'No approver named yet',
        next_action: 'invite_and_name_approver',
        family,
      });
      await expect(require(f)).rejects.toMatchObject({
        status: 403,
        response: { code: 'APPROVER_NOT_NAMED_YET' },
      });
    });

    it('is not available to a person who is not the named approver', async () => {
      const f = fixture(admitted());
      f.db.nominate(family, ids.author);
      await expect(ask(f)).resolves.toEqual({
        status: 'not_available',
        code: 'APPROVER_NOT_NAMED',
        message: 'Named approver required',
      });
      await expect(require(f)).rejects.toMatchObject({
        status: 403,
        response: { code: 'APPROVER_NOT_NAMED' },
      });
    });

    it('a nomination in this school gives nothing in another tenant or school', async () => {
      const f = fixture(admitted());
      f.db.nominate(family);
      await expect(ask(f, context(ids.foreign))).resolves.toMatchObject({
        code: 'APPROVER_NOT_NAMED',
      });
      await expect(
        ask(f, context(ids.tenant, ids.sibling)),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('is not available when the release gate is not wired', async () => {
      const f = fixture(admitted());
      const service = new ResearchGovernanceAvailabilityService(f.db.prisma, {
        get: () => {
          throw new Error('not registered');
        },
      } as ModuleRef);
      f.db.nominate(family);
      await expect(
        kind === 'panel'
          ? service.panelAvailability(context(), ids.school)
          : service.capabilityAvailability(context(), ids.school),
      ).resolves.toMatchObject({ code });
    });
  },
);
