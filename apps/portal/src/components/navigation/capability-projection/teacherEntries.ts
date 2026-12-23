/**
 * P1-56 / Feature 41 FR-010: what a release build needs before it offers or
 * opens a teaching screen. A screen declares the operations that OPEN it; a
 * route mounts it when the live projection admits their requirements
 * (TeacherEntryGate), and a teaching menu entry is offered when the release
 * screen list enables them. Both are presentation only: they can remove, never
 * grant, and authorize nothing. The backend authorizes every call. Non-release
 * builds are not restricted, as for portalRouteInBuild.
 */
import { PORTAL_ENABLED_SCREENS } from '@/release/enabled-screens';
import { currentBuildMode, isNonReleaseBuildMode } from '@/routes/release-profile-routes';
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

/** Every opening operation has a requirement and that requirement is granted. */
const opensOn = (declaration: EntryDeclaration, granted: ReadonlySet<string>) =>
  declaration.opens.every((name) => {
    const requirement = declaration.operations[name];
    return typeof requirement === 'string' && granted.has(requirement);
  });

/** Does the admitted set open this screen? An undeclared screen stays closed. */
export function entryAdmitted(href: string, admitted: ReadonlySet<string>): boolean {
  return declared(ROUTE_DECLARATIONS, href) && opensOn(ROUTE_DECLARATIONS[href], admitted);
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
