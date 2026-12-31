/**
 * Feature 78 FR-001 (BP-AUDIT-EXPORT-001): the audit evidence page has a menu
 * entry only for a person whose live projection admits `audit.export`.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import type { NavItem } from '@/hooks/useRoleNavigation/types';
import { AuditExportWizard } from '@/pages/security/audit-evidence/AuditExportWizard';
import { AUDIT_EVIDENCE_COPY } from '@/pages/security/audit-evidence/audit-evidence-copy';
import { emittable } from '@/tests/support/capability-stand-in';

const PAGE = '/admin/security/audit-evidence';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const NOW = 1_800_000_000_000;
const E = AUDIT_EVIDENCE_COPY.exports;

const ready = (ids: string[]): CapabilityProjection => ({
  status: 'ready',
  admitted: emittable(ids),
  fetchedAtMs: NOW,
});

function menu(projection: CapabilityProjection): string[] {
  const items: NavItem[] = [];
  addBoundScreenNavItems(
    (item) => items.push(item),
    () => true,
  );
  return filterNavigation(items, projection, { nowMs: NOW }).items.map((item) => item.href);
}

describe('FR-001 audit evidence way in', () => {
  it('FR-001 shows the entry and opens the page to a holder of the stored grant', () => {
    expect(menu(ready(['audit.export']))).toContain(PAGE);
    expect(routeAdmittedByGrant(PAGE, ready(['audit.export']), undefined, NOW)).toBe(true);
  });

  it('FR-001 shows no entry and opens nothing without the grant', () => {
    expect(menu(ready(['BP-AUDIT-SEARCH-001']))).not.toContain(PAGE);
    expect(routeAdmittedByGrant(PAGE, ready(['BP-AUDIT-SEARCH-001']), undefined, NOW)).toBe(false);
  });

  it('FR-001 fills the acting school, so no school id is typed', () => {
    render(<AuditExportWizard online operator={false} schoolId={SCHOOL} />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: new RegExp(E.purpose) }));
    fireEvent.click(screen.getByRole('option', { name: 'Legal hold' }));
    fireEvent.change(screen.getByRole('textbox', { name: new RegExp(E.purposeReference) }), {
      target: { value: 'CASE-7' },
    });
    fireEvent.click(screen.getByRole('button', { name: E.next }));
    expect(screen.queryByRole('textbox', { name: new RegExp(E.school) })).toBeNull();
    fireEvent.change(screen.getByLabelText(new RegExp(`^${E.windowStart}`)), {
      target: { value: '2026-01-01T08:00' },
    });
    fireEvent.change(screen.getByLabelText(new RegExp(`^${E.windowEnd}`)), {
      target: { value: '2026-02-01T08:00' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: new RegExp(E.recipient) }), {
      target: { value: 'External auditor' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: new RegExp(E.destination) }), {
      target: { value: 'Encrypted share' },
    });
    fireEvent.click(screen.getByRole('button', { name: E.next }));
    fireEvent.click(screen.getByRole('button', { name: E.next }));
    expect(screen.getByRole('note').textContent).toContain(SCHOOL);
  });
});
