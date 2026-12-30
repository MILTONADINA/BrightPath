/**
 * P1-56 / Feature 41 FR-010: what a release build needs before it offers or
 * opens a teaching screen. A screen declares the operations that OPEN it; a
 * route mounts it when the live projection admits their requirements
 * (TeacherEntryGate), and a teaching menu entry is offered when the release
 * screen list enables them. At a gated address the admission also replaces the
 * route guards' role check (gateDecidesAccess). All of it is presentation and
 * authorizes nothing: the backend authorizes every call. Non-release builds are
 * not restricted, as for portalRouteInBuild.
 */
import { matchPath } from 'react-router-dom';
import { PORTAL_ENABLED_SCREENS } from '@/release/enabled-screens';
import { currentBuildMode, isNonReleaseBuildMode, portalRouteInBuild } from '@/routes/release-profile-routes';
import { DETAIL_DECLARATIONS } from './teacherDeclarations.detail';
import { SHARED_DECLARATIONS } from './teacherDeclarations.shared';
import { RECORDS_DECLARATIONS } from './teacherDeclarations.records';
import { SETTINGS_DECLARATIONS } from './teacherDeclarations.settings';
import { TEACHING_DECLARATIONS } from './teacherDeclarations.teaching';
import type { EntryDeclaration, EntryDeclarations } from './teacherEntries.types';

export const TEACHER_NAV_DECLARATIONS: EntryDeclarations = Object.freeze({
  ...TEACHING_DECLARATIONS,
  ...SHARED_DECLARATIONS,
  ...RECORDS_DECLARATIONS,
  ...SETTINGS_DECLARATIONS,
});

export { DETAIL_DECLARATIONS };

/** The menu entries plus the screens a teaching screen opens. */
export const ROUTE_DECLARATIONS: EntryDeclarations = Object.freeze({
  ...TEACHER_NAV_DECLARATIONS,
  ...DETAIL_DECLARATIONS,
});

const declared = (declarations: EntryDeclarations, href: string) =>
  Object.prototype.hasOwnProperty.call(declarations, href);

/**
 * Every opening operation has a requirement, and that requirement is granted or,
 * where `alternatives` are passed, another capability its route accepts is.
 * An operation with no requirement never counts.
 */
const opensOn = (
  declaration: EntryDeclaration,
  granted: ReadonlySet<string>,
  alternatives: EntryDeclaration['alternatives'] = {},
) =>
  declaration.opens.every((name) => {
    const requirement = declaration.operations[name];
    if (typeof requirement !== 'string') return false;
    return granted.has(requirement) || (alternatives[name] ?? []).some((other) => granted.has(other));
  });

/** Does the admitted set open this screen? An undeclared screen stays closed. */
export function entryAdmitted(href: string, admitted: ReadonlySet<string>): boolean {
  if (!declared(ROUTE_DECLARATIONS, href)) return false;
  const declaration = ROUTE_DECLARATIONS[href];
  return opensOn(declaration, admitted, declaration.alternatives);
}

const profileRequirements = (): ReadonlySet<string> =>
  new Set(PORTAL_ENABLED_SCREENS.flatMap((screen) => [...screen.requirements]));

/** Entries only teaching work offers; they must always carry a declaration. */
const teachingEntry = (href: string) => href.startsWith('/teacher/') || href === '/grades/class-entry';

/**
 * Which menu is being drawn, not who may do anything. When every role row is
 * teacher, the entries shared with other people are teacher entries too. A
 * person who also holds another role keeps those shared entries.
 */
export function teacherOnlyMenu(roles: readonly { role: string }[] | undefined): boolean {
  return roles !== undefined && roles.length > 0 && roles.every(({ role }) => role === 'teacher');
}

export interface DeclaredEntryOptions {
  mode?: string;
  teacherOnly?: boolean;
  declarations?: EntryDeclarations;
  enabled?: ReadonlySet<string>;
}

export function declaredEntryInRelease(href: string, options: DeclaredEntryOptions = {}): boolean {
  if (isNonReleaseBuildMode(options.mode ?? currentBuildMode())) return true;
  const teaching = teachingEntry(href);
  if (!teaching && !options.teacherOnly) return true;
  const declarations = options.declarations ?? TEACHER_NAV_DECLARATIONS;
  // A shared screen nobody declared is not a teacher entry.
  if (!declared(declarations, href)) return !teaching;
  // The release list enables operations by their catalogue requirement; alternatives are a caller's matter.
  return opensOn(declarations[href], options.enabled ?? profileRequirements());
}

/**
 * May a live grant open this bound route by its address? Teaching routes need
 * their openers admitted; a shared screen is judged by its own gate.
 */
export function grantMayOpen(route: string, admitted: ReadonlySet<string>): boolean {
  if (isNonReleaseBuildMode(currentBuildMode()) || !teachingEntry(route)) return true;
  return entryAdmitted(route, admitted);
}

/** May a grant-only principal land here? Never on a screen its gate would refuse. */
export function grantMayLand(route: string, admitted: ReadonlySet<string>): boolean {
  if (isNonReleaseBuildMode(currentBuildMode())) return true;
  if (!declared(ROUTE_DECLARATIONS, route) && !teachingEntry(route)) return true;
  return entryAdmitted(route, admitted);
}

/** Addresses whose route mounts another address's gate. */
const GATE_ALIASES: Readonly<Record<string, string>> = {
  '/attendance/configured/mark': '/teacher/attendance/configured',
  '/platform-admin/settings': '/settings',
  '/teacher/dashboard': '/teacher/home',
};

/**
 * FR-010.c: may the projected menu offer this teaching entry? The admission the
 * route gate demands of that address, so it never leads to "Not available".
 * Shared screens are not judged here (ledger BM-209); non-release builds have no
 * gate.
 */
export function gateAdmits(path: string, admitted: ReadonlySet<string>, mode: string = currentBuildMode()): boolean {
  return isNonReleaseBuildMode(mode) || !teachingEntry(path) || entryAdmitted(GATE_ALIASES[path] ?? path, admitted);
}

/**
 * Is this address's access decided by the route gate alone? The route guards then skip their role check, so
 * any signed-in person reaches the gate and, without the admission, reads "Not available". True only in a
 * release build, for a built address that mounts the gate (matched whole, kept equal to the route tables by
 * route-gate.walk.test.ts) and has an opening operation: with none there is no admission to judge by.
 */
export function gateDecidesAccess(path: string): boolean {
  if (isNonReleaseBuildMode(currentBuildMode()) || !portalRouteInBuild(path)) return false;
  const address = [...Object.keys(GATE_ALIASES), ...Object.keys(ROUTE_DECLARATIONS)].find((key) => matchPath(key, path));
  if (address === undefined) return false;
  return ROUTE_DECLARATIONS[GATE_ALIASES[address] ?? address].opens.length > 0;
}
