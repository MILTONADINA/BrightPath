import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import base from './vitest.config';

/** Evidence-only loader mutations; source files are never rewritten under a running gate. */
const mutations: Record<string, Array<{ path: string; before: string; after: string }>> = {
  attendance: [
    {
      path: '/src/pages/attendance/ConfiguredSessionMark.tsx',
      before: 'onOpen={(req) => void guardedLeave(() => open(req))}',
      after: 'onOpen={(req) => void open(req)}',
    },
  ],
  assessment: [
    {
      path: '/src/pages/grades/GradeEntry.tsx',
      before: 'void guardedLeave(async () => setAssessmentId(nextAssessmentId));',
      after: 'setAssessmentId(nextAssessmentId);',
    },
  ],
  'grant-state': [
    {
      path: '/src/pages/admin/role-grants/RoleGrantsPage.tsx',
      before: 'setLastRequest(request);\n    setIssueOpen(false);',
      after:
        'setLastRequest(request);\n    setIssueDraft(EMPTY_GRANT_ISSUE);\n    setIssueOpen(false);',
    },
  ],
  'grant-request': [
    {
      path: '/src/pages/admin/role-grants/RoleGrantsPage.tsx',
      before: '!!lastRequest || hasGrantIssueInput(issueDraft) || grantId.length > 0',
      after: '(issueOpen && hasGrantIssueInput(issueDraft)) || (revokeOpen && reason.length > 0)',
      // The workspace now owns a closed revocation draft as well.
    },
  ],
  revocation: [
    {
      path: '/src/pages/admin/role-grants/RoleGrantsPage.tsx',
      before: '!!lastRequest || hasGrantIssueInput(issueDraft) || grantId.length > 0',
      after: '!!lastRequest || hasGrantIssueInput(issueDraft)',
    },
  ],
  session: [
    {
      path: '/src/contexts/useSessionManager.ts',
      before: 'return authorityChanged && hadIdentity ? forceLeave(applySession) : applySession();',
      after: 'return applySession();',
    },
    {
      path: '/src/contexts/AuthContext.tsx',
      before:
        'void forceLeave(async () => {\n      clearFinanceAuthorityQueries(queryClient);\n      setAuthorityEpoch((epoch) => epoch + 1);\n    });',
      after:
        'clearFinanceAuthorityQueries(queryClient);\n    setAuthorityEpoch((epoch) => epoch + 1);',
    },
  ],
};
mutations['r3-fee'] = [
  {
    path: '/src/pages/finance/collection/FeeDraftsPage.tsx',
    before: 'const guardedLeave = useGuardedLeave();',
    after:
      'useGuardedLeave(); const guardedLeave = async (action: () => Promise<void>) => action();',
  },
];
mutations['r3-revoke'] = [
  {
    path: '/src/pages/admin/role-grants/RoleGrantsPage.tsx',
    before: '!!lastRequest || hasGrantIssueInput(issueDraft) || grantId.length > 0',
    after: '!!lastRequest || hasGrantIssueInput(issueDraft) || (revokeOpen && reason.length > 0)',
  },
  {
    path: '/src/pages/admin/role-grants/useRevocationDraft.ts',
    before: 'if (!grantId || id === grantId) {\n      setGrantId(id);',
    after: "if (!grantId || id === grantId) {\n      setReason('');\n      setGrantId(id);",
  },
];
mutations['r3-action'] = [
  {
    path: '/src/components/unsaved-input/UnsavedInputGuardProvider.tsx',
    before: 'navigationPermitRef.current = previous;',
    after: 'if (!permit.available) navigationPermitRef.current = previous;',
  },
];
mutations['r3-notice'] = [
  {
    path: '/src/components/unsaved-input/UnsavedInputGuardProvider.tsx',
    before: 'void runAuthorized(action, acknowledgeSessionEnd).then(resolve, reject);',
    after: 'void runAuthorized(action, true).then(resolve, reject);',
  },
];
mutations['r3-correction'] = [
  {
    path: '/src/pages/finance/adjustments/CorrectionsPage.tsx',
    before: 'void guardedLeave(() => loadSource(id));',
    after: 'void loadSource(id);',
  },
];
mutations['r3-sibling'] = [
  {
    path: '/src/pages/admin/role-grants/RoleGrantsPage.tsx',
    before:
      "if (request.kind === 'issue') setIssueDraft(EMPTY_GRANT_ISSUE);\n      else closeRevoke();",
    after: 'setIssueDraft(EMPTY_GRANT_ISSUE);\n      closeRevoke();',
  },
];
const selected = process.env.BP_G58_MUTATION ?? '';
mutations['r4-generation'] = [
  {
    path: '/src/components/unsaved-input/UnsavedInputGuardProvider.tsx',
    before: 'permit?.available && (permit.forced || permit.generation === generationRef.current)',
    after: 'permit?.available',
  },
];
mutations['r4-save-generation'] = [
  {
    path: '/src/pages/finance/collection/use-versioned-collection-editor.ts',
    before: 'if (generation.current !== sentGeneration) onSavedWithNewerInput?.(saved);',
    after: 'if (generation.current < sentGeneration) onSavedWithNewerInput?.(saved);',
  },
];
mutations['r4-traversal-generation'] = [
  {
    path: '/src/components/unsaved-input/UnsavedInputGuardProvider.tsx',
    before: '(allowedTarget.forced || allowedTarget.generation === generationRef.current)',
    after: 'true',
  },
];
const edits = mutations[selected];
if (!edits) throw new Error(`Unknown G5.8 mutation: ${selected}`);
const applied = new Set<string>();
const mutation: Plugin = {
  name: 'g58-evidence-only-mutation',
  enforce: 'pre',
  transform(code, id) {
    const edit = edits.find((entry) => id.split('?')[0].endsWith(entry.path));
    if (!edit) return;
    if (code.split(edit.before).length !== 2)
      throw new Error(`Mutation target drifted: ${edit.path}`);
    applied.add(edit.path);
    console.log(`G58_MUTATION_APPLIED ${selected} ${edit.path}`);
    return { code: code.replace(edit.before, edit.after), map: null };
  },
  buildEnd() {
    // The log marker is mandatory evidence; a failed test without it is not a mutation proof.
    if (applied.size === 0) console.log(`G58_MUTATION_NOT_APPLIED ${selected}`);
  },
};
export default defineConfig({ ...base, plugins: [mutation, ...(base.plugins ?? [])] });
