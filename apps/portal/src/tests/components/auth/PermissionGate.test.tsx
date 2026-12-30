import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

type PermissionsState = {
  isLoading: boolean;
  granted: string[];
  roles: string[];
};
// Role/permission strings here are the client presentation vocabulary only;
// the backend remains the authorization boundary (CLAUDE.md rule 8).

const perms = vi.hoisted(() => ({
  state: { isLoading: false, granted: [], roles: [] } as PermissionsState,
  hasPermission: vi.fn<(p: string) => boolean>(),
  hasAll: vi.fn<(ps: string[]) => boolean>(),
  hasAny: vi.fn<(ps: string[]) => boolean>(),
  hasRole: vi.fn<(r: string) => boolean>(),
  hasAnyRole: vi.fn<(rs: string[]) => boolean>(),
}));

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    isLoading: perms.state.isLoading,
    roles: perms.state.roles,
    hasPermission: perms.hasPermission,
    hasAll: perms.hasAll,
    hasAny: perms.hasAny,
    hasRole: perms.hasRole,
    hasAnyRole: perms.hasAnyRole,
  }),
}));

import { PermissionGate, RoleGate, ConditionalRender } from '@/components/auth/PermissionGate';
import { PERMISSIONS } from '@/lib/rbac/permissions';
import { ROLES } from '@/lib/rbac/roles';

const P_VIEW = PERMISSIONS.STUDENTS_VIEW;
const P_EDIT = PERMISSIONS.STUDENTS_UPDATE;
const TEACHER = ROLES.TEACHER;
const PRINCIPAL = ROLES.PRINCIPAL;
const fallback = <span>denied</span>;

beforeEach(() => {
  perms.state = { isLoading: false, granted: [], roles: [] };
  perms.hasPermission.mockImplementation((p) => perms.state.granted.includes(p));
  perms.hasAll.mockImplementation((ps) => ps.every((p) => perms.state.granted.includes(p)));
  perms.hasAny.mockImplementation((ps) => ps.some((p) => perms.state.granted.includes(p)));
  perms.hasRole.mockImplementation((r) => perms.state.roles.includes(r));
  perms.hasAnyRole.mockImplementation((rs) => rs.some((r) => perms.state.roles.includes(r)));
});

describe('PermissionGate', () => {
  it('renders neither children nor fallback while permissions load', () => {
    perms.state.isLoading = true;
    perms.state.granted = [P_VIEW];
    render(<PermissionGate permission={P_VIEW} fallback={fallback}><span>content</span></PermissionGate>);
    expect(screen.queryByText('content')).toBeNull();
    expect(screen.queryByText('denied')).toBeNull();
  });

  it('renders children for a granted permission and the fallback for a missing one', () => {
    perms.state.granted = [P_VIEW];
    const { rerender } = render(<PermissionGate permission={P_VIEW} fallback={fallback}><span>content</span></PermissionGate>);
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(perms.hasPermission).toHaveBeenCalledWith(P_VIEW);
    rerender(<PermissionGate permission={P_EDIT} fallback={fallback}><span>content</span></PermissionGate>);
    expect(screen.queryByText('content')).toBeNull();
    expect(screen.getByText('denied')).toBeInTheDocument();
  });

  it('requireAll denies when only one of several permissions is held; any-of admits it', () => {
    perms.state.granted = [P_VIEW];
    const { rerender } = render(
      <PermissionGate permissions={[P_VIEW, P_EDIT]} requireAll fallback={fallback}><span>content</span></PermissionGate>,
    );
    expect(screen.getByText('denied')).toBeInTheDocument();
    expect(perms.hasAll).toHaveBeenCalledWith([P_VIEW, P_EDIT]);
    rerender(<PermissionGate permissions={[P_VIEW, P_EDIT]} fallback={fallback}><span>content</span></PermissionGate>);
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(perms.hasAny).toHaveBeenCalledWith([P_VIEW, P_EDIT]);
  });

  it('renders nothing by default when denied (no fallback given)', () => {
    const { container } = render(<PermissionGate permission={P_EDIT}><span>content</span></PermissionGate>);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('RoleGate', () => {
  it('renders nothing while roles load', () => {
    perms.state.isLoading = true;
    perms.state.roles = [TEACHER];
    const { container } = render(<RoleGate role={TEACHER} fallback={fallback}><span>content</span></RoleGate>);
    expect(container).toBeEmptyDOMElement();
  });

  it('admits a held role and refuses another with the fallback', () => {
    perms.state.roles = [TEACHER];
    const { rerender } = render(<RoleGate role={TEACHER} fallback={fallback}><span>content</span></RoleGate>);
    expect(screen.getByText('content')).toBeInTheDocument();
    rerender(<RoleGate role={PRINCIPAL} fallback={fallback}><span>content</span></RoleGate>);
    expect(screen.queryByText('content')).toBeNull();
    expect(screen.getByText('denied')).toBeInTheDocument();
  });

  it('requireAll over roles needs every role; any-of needs one', () => {
    perms.state.roles = [TEACHER];
    const { rerender } = render(
      <RoleGate roles={[TEACHER, PRINCIPAL]} requireAll fallback={fallback}><span>content</span></RoleGate>,
    );
    expect(screen.getByText('denied')).toBeInTheDocument();
    rerender(<RoleGate roles={[TEACHER, PRINCIPAL]} fallback={fallback}><span>content</span></RoleGate>);
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(perms.hasAnyRole).toHaveBeenCalledWith([TEACHER, PRINCIPAL]);
  });
});

describe('ConditionalRender', () => {
  it('renders children when the condition holds and the fallback when it does not', () => {
    const { rerender } = render(<ConditionalRender condition={false} fallback={fallback}><span>content</span></ConditionalRender>);
    expect(screen.queryByText('content')).toBeNull();
    expect(screen.getByText('denied')).toBeInTheDocument();
    rerender(<ConditionalRender condition><span>content</span></ConditionalRender>);
    expect(screen.getByText('content')).toBeInTheDocument();
  });
});
