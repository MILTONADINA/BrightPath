import 'reflect-metadata';
import type { Type } from '@nestjs/common';
import { RedirectAllowlistLifecycleController } from '../common/security-content/redirect-allowlist-lifecycle.controller';
import { SecurityProfileLifecycleController } from '../common/session-custody/security-profile-lifecycle.controller';
import {
  RESPONSE_DTO_KEY,
  declaredResponseKeys,
  projectResponse,
} from '../common/validation/response-projection';
import { SecurityEntryProceduresController } from './security-entry-procedures.controller';
import { SecurityRetentionPoliciesController } from './security-retention-policies.controller';

const ROUTES = ['draft', 'publish', 'drafts', 'versions', 'inForce'] as const;
const CONTROLLERS = [
  SecurityEntryProceduresController,
  SecurityRetentionPoliciesController,
  SecurityProfileLifecycleController,
  RedirectAllowlistLifecycleController,
];
const bound = (controller: { prototype: object }, route: string) =>
  Reflect.getMetadata(
    RESPONSE_DTO_KEY,
    (controller.prototype as Record<string, object>)[route],
  ) as Type<unknown>;

/** Columns a stored row carries that no client is owed. */
const INTERNAL = {
  tenant_id: 't',
  organization_id: 's',
  intent_id: 'i',
  request_digest: 'd',
};

describe('feature 33 governed record responses (feature 53 FR-006)', () => {
  it.each(CONTROLLERS)('%p projects every route', (controller) => {
    for (const route of ROUTES) {
      const dto = bound(controller, route);
      expect(dto).toBeDefined();
      expect(declaredResponseKeys(dto).length).toBeGreaterThan(0);
    }
  });

  it.each(CONTROLLERS)(
    '%p never returns a tenant, intent or digest column',
    (controller) => {
      for (const route of ['draft', 'publish'] as const) {
        const row = { id: 'row', ...INTERNAL };
        expect(projectResponse(bound(controller, route), row)).toEqual({
          id: 'row',
        });
      }
      for (const route of ['drafts', 'versions'] as const) {
        const page = {
          data: [{ id: 'row', ...INTERNAL }],
          has_more: false,
          next_cursor: null,
        };
        expect(projectResponse(bound(controller, route), page)).toEqual({
          data: [{ id: 'row' }],
          has_more: false,
          next_cursor: null,
        });
      }
    },
  );
});
