/**
 * BPA-DEPARTMENT-ACCEPTANCE FR-005: where `DepartmentAtomicRow
 * .implementation_authors` comes from.
 *
 * The validator receives the implementation authors of a row as an input, and
 * that input is taken from the commit identities of the row's D3/D4 change,
 * never from a free-text field. A row submitted to the CI report therefore
 * names its change by exact commit (`implementation_refs`), and the identities
 * are read from those commits by an injected identity source. A submitted row
 * that carries `implementation_authors` itself is malformed input.
 *
 * Each named commit is bound to the row's own D3/D4 change: it must be a
 * single-parent (or root) commit in the history of the evaluated HEAD that
 * changes at least one path the graph's D3/D4 tasks declare for the row's
 * requirement (graph-department-acceptance-boundary.helper.ts). Any other
 * commit, however real, resolves to no identity and the row is refused.
 *
 * Identities of one commit (O-12-1: the same human or the same agent session
 * tree is not independent):
 *   - `commit-author:<email>` and `commit-committer:<email>`;
 *   - `claude-session:<id>` for every `Claude-Session` trailer.
 *
 * Pure: the git call is injected (`runGit`), so this file reads no
 * environment, network, database or clock. Normative clause: INV-VERIFY-091.
 */
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import type { ImplementationBoundaries } from './graph-department-acceptance-boundary.helper';
import type { DepartmentAtomicRow } from './graph-department-acceptance-policy-helper';

/**
 * Resolves one implementation reference to its commit identities, or to none
 * when the commit is not a change to `boundary` (the row's D3/D4 write paths).
 */
export type ImplementationIdentitySource = (
  ref: string,
  boundary: readonly string[],
) => readonly string[];

/** An exact commit of the D3/D4 change: `commit:<40 lowercase hex>`. */
export const IMPLEMENTATION_REF_PATTERN = /^commit:[0-9a-f]{40}$/;

/** The row shape the CI report accepts (FR-005: no free-text authors). */
export interface DepartmentAtomicRowInput {
  readonly requirement_id: string;
  readonly catalogue_operation_id: string;
  readonly acceptance_ids: readonly string[];
  /** Exact commits of the D3/D4 change; the authors are read from them. */
  readonly implementation_refs: readonly string[];
  readonly target_profile: string | null;
}

/** `git show` arguments whose output `parseGitCommitIdentities` reads. */
export const GIT_IDENTITY_FORMAT =
  '--format=%ae%x00%ce%x00%(trailers:key=Claude-Session,valueonly,separator=%x00)';

/**
 * `git diff-tree` arguments listing the paths one commit changes. Without `-m`
 * a merge commit lists nothing, so a merge (whose author did not write the
 * merged change) never binds to a boundary.
 */
export const GIT_CHANGED_PATHS_ARGS: readonly string[] = Object.freeze([
  'diff-tree',
  '--no-commit-id',
  '--name-only',
  '-r',
  '--root',
]);

function malformed(rowKey: string, problem: string): never {
  throw new DomainException(
    ErrorCode.VALIDATION_DEPARTMENT_ACCEPTANCE_MALFORMED_INPUT,
    `Malformed department acceptance input at ${rowKey}: ${problem}`,
    { row_key: rowKey, problem },
  );
}

/** The identities `git show -s GIT_IDENTITY_FORMAT <sha>` printed. */
export function parseGitCommitIdentities(output: string): string[] {
  const [author = '', committer = '', ...sessions] = output
    .replace(/\n+$/, '')
    .split('\u0000')
    .map((part) => part.trim());
  const identities = new Set<string>();
  if (author) identities.add(`commit-author:${author.toLowerCase()}`);
  if (committer) identities.add(`commit-committer:${committer.toLowerCase()}`);
  for (const session of sessions) {
    if (session) identities.add(`claude-session:${session}`);
  }
  return [...identities].sort();
}

/**
 * An identity source backed by git. `runGit(args)` returns stdout or throws;
 * a reference that is not an exact commit, or a commit git cannot show,
 * resolves to no identity (the caller then refuses the row). The object is
 * peeled with `^{commit}`: `git show` of a blob or tree id exits 0 and prints
 * its content, which would otherwise be parsed as commit identities.
 *
 * FR-005 binding to the row's own D3/D4 change: the commit must be an
 * ancestor of (or equal to) HEAD and must change at least one boundary path;
 * otherwise it resolves to no identity.
 */
export function gitCommitIdentitySource(
  runGit: (args: readonly string[]) => string,
): ImplementationIdentitySource {
  return (ref: string, boundary: readonly string[]) => {
    if (!IMPLEMENTATION_REF_PATTERN.test(ref)) return [];
    const sha = ref.slice('commit:'.length);
    const commit = `${sha}^{commit}`;
    let output: string;
    let changed: string;
    try {
      output = runGit(['show', '-s', GIT_IDENTITY_FORMAT, commit]);
      changed = runGit([...GIT_CHANGED_PATHS_ARGS, commit]);
      runGit(['merge-base', '--is-ancestor', sha, 'HEAD']);
    } catch {
      return [];
    }
    const declared = new Set(boundary);
    const inBoundary = changed
      .split('\n')
      .some((path) => path !== '' && declared.has(path));
    return inBoundary ? parseGitCommitIdentities(output) : [];
  };
}

/** Refuses every reference: the fail-closed default when none is injected. */
export const NO_IMPLEMENTATION_IDENTITY_SOURCE: ImplementationIdentitySource =
  () => [];

/**
 * Turn submitted rows into validator rows, deriving `implementation_authors`
 * from the exact commits each row names (FR-005). A row that supplies
 * `implementation_authors`, names no commit, names anything but an exact
 * commit, has no declared D3/D4 boundary for its requirement, or names a
 * commit that is not a change to that boundary is malformed input.
 */
export function resolveDepartmentRows(
  inputs: readonly DepartmentAtomicRowInput[],
  source: ImplementationIdentitySource,
  boundaries: ImplementationBoundaries,
): DepartmentAtomicRow[] {
  return inputs.map((input) => {
    const key = `${String(input?.requirement_id)}|${String(
      input?.catalogue_operation_id,
    )}`;
    if (typeof input !== 'object' || input === null) {
      malformed(key, 'row must be an object');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'implementation_authors')) {
      malformed(
        key,
        'implementation_authors is read from implementation_refs, never supplied',
      );
    }
    const refs: unknown = input.implementation_refs;
    if (!Array.isArray(refs) || refs.length === 0) {
      malformed(key, 'implementation_refs is missing');
    }
    const boundary = boundaries.get(String(input.requirement_id)) ?? [];
    if (boundary.length === 0) {
      malformed(key, 'no D3/D4 implementation boundary for the requirement');
    }
    const authors = new Set<string>();
    for (const ref of refs) {
      if (typeof ref !== 'string' || !IMPLEMENTATION_REF_PATTERN.test(ref)) {
        malformed(key, 'implementation_refs must name exact commits');
      }
      const identities = source(ref, boundary);
      if (identities.length === 0) {
        malformed(key, `${ref} is not a D3/D4 change of this row`);
      }
      for (const identity of identities) authors.add(identity);
    }
    return {
      requirement_id: input.requirement_id,
      catalogue_operation_id: input.catalogue_operation_id,
      acceptance_ids: input.acceptance_ids,
      implementation_authors: [...authors].sort(),
      target_profile: input.target_profile,
    };
  });
}
