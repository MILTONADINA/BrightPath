import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 lifecycle disk fixture rejects drift and accepts restoration', (t) => {
  const value = fixture();
  const clean = { contract: value.contract, documents: [...value.documents] };
  const violating = structuredClone(clean);
  violating.contract.permanent_question = 'Did it compile?';
  fixtureRestoreProof(t, 'lifecycle', violating, clean, (input) => {
    try {
      validateLifecycleData(input.contract, new Map(input.documents));
      return [];
    } catch (error) {
      return [error.message];
    }
  });
});
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  loadLifecycleInputs,
  validateLifecycleData,
} from './check-masterpiece-lifecycle.mjs';

function fixture() {
  const loaded = loadLifecycleInputs();
  return {
    contract: structuredClone(loaded.contract),
    documents: new Map(loaded.documents),
  };
}

function rejects(mutator, pattern) {
  const value = fixture();
  mutator(value);
  assert.throws(
    () => validateLifecycleData(value.contract, value.documents),
    pattern,
  );
}

test('the checked-in lifecycle contract is coherent', () => {
  const value = fixture();
  assert.doesNotThrow(() => validateLifecycleData(value.contract, value.documents));
});

test('the permanent question cannot drift', () => {
  rejects(({ contract }) => {
    contract.permanent_question = 'Did the code compile?';
  }, /permanent_question changed/);
});

test('the specification-integrity question cannot drift', () => {
  rejects(({ contract }) => {
    contract.specification_integrity_question = 'Did somebody approve the document?';
  }, /specification_integrity_question changed/);
});

test('all twelve always-on questions are required in order', () => {
  rejects(({ contract }) => {
    contract.always_on_questions.splice(5, 1);
  }, /exactly 12/);
});

test('all eleven production lifecycle phases are required in order', () => {
  rejects(({ contract }) => {
    contract.phases.splice(8, 1);
  }, /exactly 11/);
});

test('a phase cannot claim an empty evidence gate', () => {
  rejects(({ contract }) => {
    contract.phases[7].exit_evidence = [];
  }, /requires substantive exit evidence/);
});

test('product approval cannot replace independent semantic review', () => {
  rejects(({ contract }) => {
    contract.phases[1].exit_evidence = [
      'approved actors, workflows, scope, glossary, and measurable success measures',
    ];
  }, /independent semantic review/);
});

test('the requirement-to-recovery chain cannot be shortened', () => {
  rejects(({ contract }) => {
    contract.traceability_chain.pop();
  }, /traceability_chain must be exactly/);
});

test('material production and security decisions remain engineer-owned', () => {
  rejects(({ contract }) => {
    contract.decision_boundary.engineer_must_decide_if_any = ['style'];
  }, /engineer_must_decide_if_any must be exactly/);
});

test('the loop order cannot skip SPECIFY', () => {
  rejects(({ contract }) => {
    contract.loop.steps = ['DETECT', 'CLASSIFY', 'FIX', 'VERIFY', 'RECORD'];
  }, /loop.steps must be exactly/);
});

test('historical findings cannot become a skip list', () => {
  rejects(({ contract }) => {
    contract.loop.history_policy = 'Skip every known title.';
  }, /never suppress a recurrence/);
});

test('the fresh zero anchor cannot count as repeat one', () => {
  rejects(({ contract }) => {
    contract.convergence.anchor.counts_as_repeat = true;
  }, /fresh zero anchor must not count/);
});

test('the finish line is the INV-VERIFY-053 ledger stopping condition, not a repeat count', () => {
  rejects(({ contract }) => {
    contract.convergence.stopping_condition = 'two fresh-process zeros on one unchanged anchor';
  }, /convergence\.stopping_condition omits required text/);
  rejects(({ contract }) => {
    contract.convergence.ledger_rule = 'zero open binding findings at high or critical';
  }, /convergence\.ledger_rule omits required text: zero unadjudicated critical-category hypotheses/);
  rejects(({ contract }) => {
    contract.acceptance_criteria[15].criterion = 'A second complete fresh-process repeat returns zero and records repeat count 2/2.';
  }, /MP-AC-016/);
});

test('deleting the workflow stopping-condition paragraph fails the gate', () => {
  rejects(({ documents }) => {
    const relative = 'docs/architecture/MASTERPIECE_WORKFLOW.md';
    documents.set(
      relative,
      documents.get(relative).replace(
        /### Stopping condition \(INV-VERIFY-053, INV-VERIFY-056\)[\s\S]*?(?=\n### )/u,
        '',
      ),
    );
  }, /MASTERPIECE_WORKFLOW\.md omits required text: ### Stopping condition/);
});

test('corpus, detector, TCB, and owner boundaries must be frozen', () => {
  rejects(({ contract }) => {
    contract.convergence.frozen_inputs = ['source tree'];
  }, /frozen_inputs is incomplete/);
});

test('a contract or evidence change must reset convergence', () => {
  rejects(({ contract }) => {
    contract.convergence.reset_on = ['actionable finding'];
  }, /reset_on is incomplete/);
});

test('completion cannot collapse code convergence into production completion', () => {
  rejects(({ contract }) => {
    contract.completion_states = ['DONE'];
  }, /completion_states must be exactly/);
});

test('Codex, Claude Code, and Cursor use exact thin adapters', () => {
  rejects(({ contract }) => {
    contract.tool_adapters[2].path = 'PRIVATE_CURSOR_PROMPT.md';
  }, /missing, duplicate, or redirected/);
});

test('all acceptance criteria remain present, ordered, and phase-bound', () => {
  rejects(({ contract }) => {
    contract.acceptance_criteria.splice(12, 1);
  }, /exactly 17/);
  rejects(({ contract }) => {
    contract.acceptance_criteria[0].phase = 'MP-PHASE-99';
  }, /unknown phase/);
});

test('a critical acceptance criterion cannot be replaced by green prose', () => {
  rejects(({ contract }) => {
    contract.acceptance_criteria[12].criterion = 'The agent says it reviewed everything and reports green.';
  }, /is not substantive|omits required text/);
});

test('the canonical workflow and executable prompt carry both permanent control questions', () => {
  for (const relative of [
    'docs/architecture/MASTERPIECE_WORKFLOW.md',
    'scripts/masterpiece/loop.py',
  ]) {
    rejects(({ documents }) => {
      documents.set(
        relative,
        documents.get(relative).replace(/What/gu, 'Which'),
      );
    }, new RegExp(relative.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('the canonical specification-integrity question cannot disappear', () => {
  for (const relative of [
    'docs/architecture/MASTERPIECE_WORKFLOW.md',
    'scripts/masterpiece/loop.py',
  ]) {
    rejects(({ documents }) => {
      documents.set(
        relative,
        documents
          .get(relative)
          .replace(/What objective evidence shows/gu, 'Which evidence once showed'),
      );
    }, new RegExp(relative.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('contextual adapters need not duplicate questions or prescribed boilerplate', () => {
  const value = fixture();
  const adapters = [
    ...value.contract.tool_adapters.map(({ path }) => path),
    ...[...value.documents.keys()].filter((relative) => relative.endsWith('/SKILL.md')),
  ];
  for (const relative of adapters) {
    value.documents.set(relative, [
      relative.endsWith('.mdc') ? 'alwaysApply: true' : '',
      `For governed lifecycle work, use ${value.contract.operational_workflow}.`,
      `Repository requirements remain in ${value.contract.normative_spec}.`,
      'For verification evidence, use docs/audit/VERIFICATION.md.',
    ].join('\n'));
  }
  assert.doesNotThrow(() => validateLifecycleData(value.contract, value.documents));
});

test('every adapter retains its applicable canonical authority references', () => {
  const value = fixture();
  const adapters = [
    ...value.contract.tool_adapters.map(({ path }) => path),
    ...[...value.documents.keys()].filter((relative) => relative.endsWith('/SKILL.md')),
  ];
  for (const relative of adapters) {
    const required = [value.contract.operational_workflow, value.contract.normative_spec];
    if (relative.endsWith('/SKILL.md')) required.push('docs/audit/VERIFICATION.md');
    for (const authority of required) {
      rejects(({ documents }) => {
        documents.set(relative, documents.get(relative).replaceAll(authority, 'PRIVATE_WORKFLOW.md'));
      }, /omits required text/);
    }
  }
});

test('reusable Claude workflows cannot restore stale private instructions', () => {
  for (const relative of [
    '.claude/skills/audit-loop/SKILL.md',
    '.claude/skills/docker-verify/SKILL.md',
    '.claude/skills/masterpiece-round/SKILL.md',
    '.claude/skills/verify/SKILL.md',
  ]) {
    for (const staleInstruction of [
      '--allow-all',
      'packages/dart-sdk` (535 .dart files) is an ORPHAN',
      'ALREADY FIXED — DO NOT RE-REPORT',
    ]) {
      rejects(({ documents }) => {
        documents.set(relative, `${documents.get(relative)}\n${staleInstruction}\n`);
      }, /embeds stale private workflow text/);
    }
  }
});

test('scoped Claude operations cannot restore stale memory or unsafe deploy shortcuts', () => {
  for (const relative of [
    '.claude/skills/ci-health/SKILL.md',
    '.claude/skills/edge-deploy-drift/SKILL.md',
    '.claude/skills/gap-close/SKILL.md',
    '.claude/skills/no-score-inflation/SKILL.md',
    '.claude/skills/owner-backlog/SKILL.md',
    '.claude/skills/pentest/SKILL.md',
    '.claude/skills/prod-triage/SKILL.md',
    '.claude/skills/q-status/SKILL.md',
    '.claude/skills/reconcile-docs/SKILL.md',
    '.claude/skills/split-god-file/SKILL.md',
  ]) {
    for (const staleInstruction of [
      'trust the handoff',
      'supabase db push',
      'npm run swagger',
      '~/.claude/projects/',
    ]) {
      rejects(({ documents }) => {
        documents.set(relative, `${documents.get(relative)}\n${staleInstruction}\n`);
      }, /stale or unsafe operational text/);
    }
  }
});

test('a new Claude skill cannot bypass lifecycle classification', () => {
  rejects(({ documents }) => {
    documents.set(
      '.claude/skills/unclassified/SKILL.md',
      'This unclassified private workflow silently changes completion.',
    );
  }, /classified Claude skill adapters/);
});

test('the executable prompt must keep both named control sections', () => {
  rejects(({ documents }) => {
    const relative = 'scripts/masterpiece/loop.py';
    documents.set(relative, documents.get(relative).replace('=== PERMANENT SPECIFICATION-INTEGRITY QUESTION ===', '=== QUESTION REMOVED ==='));
  }, /PERMANENT SPECIFICATION-INTEGRITY QUESTION/);
  rejects(({ documents }) => {
    const relative = 'scripts/masterpiece/loop.py';
    documents.set(relative, documents.get(relative).replace('=== PERMANENT IMPLEMENTATION-CONFORMANCE QUESTION ===', '=== QUESTION REMOVED ==='));
  }, /PERMANENT IMPLEMENTATION-CONFORMANCE QUESTION/);
});

test('INV-VERIFY-068 cannot downgrade a categorical finding by reviewer opinion', () => {
  const value = fixture();
  assert.match(
    value.documents.get(value.contract.normative_spec),
    /Categorical paths are not subject to reviewer opinion/u,
  );
  rejects(({ contract, documents }) => {
    const relative = contract.normative_spec;
    documents.set(
      relative,
      documents.get(relative).replace(
        'Categorical paths are not subject to reviewer opinion',
        'Reviewer opinion may lower a categorical severity',
      ),
    );
  }, /PLATFORM_INVARIANTS_SPEC\.md omits required text: Categorical paths/);
});

test('INV-VERIFY-053 keeps residual mediums outside the zero rule', () => {
  const value = fixture();
  assert.match(
    value.documents.get(value.contract.normative_spec),
    /the zero rule above does not apply to residual mediums/u,
  );
  rejects(({ contract, documents }) => {
    const relative = contract.normative_spec;
    documents.set(
      relative,
      documents.get(relative).replace(
        'the zero rule above does not apply to residual mediums',
        'residual mediums are counted as open findings',
      ),
    );
  }, /PLATFORM_INVARIANTS_SPEC\.md omits required text: the zero rule above/);
});

test('INV-VERIFY-077 invalidates a module when its own files change', () => {
  const value = fixture();
  assert.match(
    value.documents.get(value.contract.normative_spec),
    /or when any file the module itself contains changes/u,
  );
  rejects(({ contract, documents }) => {
    const relative = contract.normative_spec;
    documents.set(
      relative,
      documents.get(relative).replace(
        'or when any file the module itself contains changes',
        'and only imported files invalidate it',
      ),
    );
  }, /PLATFORM_INVARIANTS_SPEC\.md omits required text: or when any file the module itself/);
});

test('no CODE-CONVERGED feature row states the retired two-zero rule', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const featuresDir = path.join(root, 'features');
  const offenders = [];
  const featureFiles = fs.readdirSync(featuresDir).filter((item) => /^feature-.*\.md$/u.test(item));
  // INV-VERIFY-002: an empty or missing features/ tree must not read as "no offenders".
  assert.ok(featureFiles.length > 0, `no feature-*.md files under ${featuresDir}`);
  for (const name of featureFiles) {
    fs.readFileSync(path.join(featuresDir, name), 'utf8').split('\n').forEach((line, index) => {
      if (line.includes('CODE-CONVERGED') && /two (qualifying )?(unchanged )?(fresh-process|exact|repeats)/iu.test(line)) {
        offenders.push(`${name}:${index + 1}`);
      }
    });
  }
  assert.deepEqual(offenders, []);
});

test('the machine contract remains governed by all four normative lifecycle clauses', () => {
  rejects(({ contract, documents }) => {
    const relative = contract.normative_spec;
    documents.set(relative, documents.get(relative).replace('### INV-VERIFY-053 —', '### REMOVED-053 —'));
  }, /INV-VERIFY-053/);
});
