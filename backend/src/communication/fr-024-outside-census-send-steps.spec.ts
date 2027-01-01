/**
 * features/feature-09 FR-024 (finding SEC-135): three send steps sat outside
 * the send-step census and were authorized by role labels alone. Emailing a
 * report card and requesting a message approval need
 * communication.message.send; reviewing one releases a dispatch and needs
 * communication.broadcast.send. All three go through CommCapabilityRouteGuard
 * (deny by default).
 *
 * FR-024 carries no registered requirement id (feature 09 decision 2026-11-27,
 * SUMMARY ROW IDS), so these titles say NOT_PROVEN and credit no row.
 */
import { ForbiddenException, type Type } from '@nestjs/common';
import { GUARDS_METADATA, MODULE_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { RolesGuard } from '../auth/roles.guard';
import { ReportCardEmailController } from '../notifications/report-card-email.controller';
import { ReportCardEmailModule } from '../notifications/report-card-email.module';
import { CommunicationApprovalsController } from './communication-approvals.controller';
import { CommCapabilityRouteGuard } from './comm-send-permission.guard';
import {
  COMM_CAPABILITY_GRANTS,
  COMM_CAPABILITY_NOT_GRANTED,
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from './outbox/comm-capability-grants';

import { StoredCommCapabilityGrants } from './outbox/comm-stored-grants';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const NO_ID =
  'NOT_PROVEN (FR-024 carries no registered requirement id: feature 09 decision 2026-11-27)';

type Handler = (...args: never[]) => unknown;
const approvals = CommunicationApprovalsController.prototype;
const ROUTES: Array<[string, Type, Handler, string]> = [
  [
    'POST notifications/send-report-card',
    ReportCardEmailController,
    ReportCardEmailController.prototype.send,
    'communication.message.send',
  ],
  [
    'POST communication/approvals',
    CommunicationApprovalsController,
    approvals.create,
    'communication.message.send',
  ],
  [
    'POST communication/approvals/:id/review',
    CommunicationApprovalsController,
    approvals.review,
    'communication.broadcast.send',
  ],
];

class RecordingGrants implements CommCapabilityGrantSource {
  readonly asked: CommCapabilityRequest[] = [];
  isGranted(request: CommCapabilityRequest): Promise<boolean> {
    this.asked.push(request);
    return Promise.resolve(true);
  }
}

/** A principal by role label, with a forged tenant in the body. */
const request = () => ({
  user: { sub: ACTOR, tenant_id: TENANT, role: 'principal' },
  authorizedRoles: ['principal'],
  authorizedRoleRows: [{ role: 'principal', organization_id: SCHOOL }],
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
  body: { tenant_id: OTHER_TENANT },
});

function run(
  grants: CommCapabilityGrantSource,
  controller: Type,
  handler: Handler,
): Promise<boolean> {
  const guard = new CommCapabilityRouteGuard(new Reflector(), grants);
  return guard.canActivate(
    new ExecutionContextHost([request()], controller, handler),
  );
}

function metadataList(key: string, target: object): unknown[] {
  const value: unknown = Reflect.getMetadata(key, target);
  return Array.isArray(value) ? value : [];
}

describe(`feature-09 FR-024 send steps outside the census need a capability ${NO_ID}`, () => {
  it.each(ROUTES)(
    `FR-024 %s runs the capability guard after the role guard ${NO_ID}`,
    (_route, controller, handler) => {
      expect(metadataList(GUARDS_METADATA, controller)).toContain(RolesGuard);
      expect(metadataList(GUARDS_METADATA, handler)).toContain(
        CommCapabilityRouteGuard,
      );
    },
  );

  it.each(ROUTES)(
    `FR-024 %s refuses a role label without a grant ${NO_ID}`,
    async (_route, controller, handler) => {
      await expect(
        run(new DenyAllCommCapabilityGrants(), controller, handler),
      ).rejects.toThrow(new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED));
    },
  );

  it.each(ROUTES)(
    `FR-024 %s asks its capability for the session tenant, actor and school ${NO_ID}`,
    async (_route, controller, handler, capability) => {
      const grants = new RecordingGrants();
      await expect(run(grants, controller, handler)).resolves.toBe(true);
      expect(grants.asked).toEqual([
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          actorId: ACTOR,
          capability,
        },
      ]);
    },
  );

  it(`FR-024 the report card module binds the stored grant source ${NO_ID}`, () => {
    expect(
      metadataList(MODULE_METADATA.PROVIDERS, ReportCardEmailModule),
    ).toContainEqual({
      provide: COMM_CAPABILITY_GRANTS,
      useClass: StoredCommCapabilityGrants,
    });
  });
});
