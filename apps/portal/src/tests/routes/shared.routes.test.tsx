import { Suspense, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { RBACRouteWrapper } from '@/routes/route-utils';
import { sharedRoutes } from '@/routes/shared.routes';

const indexElementFor = (path: string): ReactElement => {
  const route = sharedRoutes.find((candidate) => candidate.path === path);
  expect(route).toBeDefined();
  expect(route?.children).toHaveLength(1);
  const element = route?.children?.[0].element;
  expect(element).toBeDefined();
  return element as ReactElement;
};

describe('shared security routes', () => {
  it('keeps mandatory MFA setup outside the capability wrapper', () => {
    const element = indexElementFor('/security/mfa');

    expect(element.type).toBe(Suspense);
    expect(element.type).not.toBe(RBACRouteWrapper);
  });

  it('keeps ordinary security management routes RBAC protected', () => {
    expect(indexElementFor('/security/sessions').type).toBe(RBACRouteWrapper);
  });

  // FR-016 / O-05-2: support impersonation is absent from release 1. The route
  // is deliberately not registered (absent, not merely denied), in shared and
  // admin routes alike; the earlier assertion that it is RBAC-wrapped predates
  // that decision and is retired in favour of this absence proof.
  it('registers no impersonation audit route in release 1', () => {
    const paths = sharedRoutes.map((route) => route.path);
    expect(paths).not.toContain('/security/impersonation-audit');
    expect(paths.filter((path) => /impersonat/i.test(path ?? ''))).toEqual([]);
  });
});
