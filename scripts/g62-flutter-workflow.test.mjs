// INV-VERIFY-001: offline workflow guard; all executed workflow tools are its own stubs.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { fixture, put, source, run, proof, repo } from './g62-fixture.mjs';
test('Flutter workflow guard clean/fail/restore', (t) => {
  const library = execFileSync('git', ['ls-files', 'apps/flutter/lib'], { cwd: repo, encoding: 'utf8' })
    .trim().split('\n').filter((path) => path.endsWith('.dart'));
  const root = fixture(t, [...library, '.github/workflows/flutter-ci.yml', '.github/workflows/ios-build.yml',
    '.github/workflows/android-build.yml', '.github/workflows/flutter-release.yml',
    'apps/flutter/.fvmrc', 'apps/flutter/pubspec.lock', 'packages/dart-sdk/mobile/pubspec.lock',
    'scripts/mobile-dart-sdk.sh', 'scripts/ci-local-gates.sh', 'scripts/generate-android-keystore.sh',
    'scripts/check-native-release-ref.sh', 'scripts/check-native-release-approval.sh',
    'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md']);
  assert.equal(run(root, 'git', ['init', '-q']).code, 0);
  assert.equal(run(root, 'git', ['add', 'apps/flutter/pubspec.lock', 'packages/dart-sdk/mobile/pubspec.lock']).code, 0);
  const path = '.github/workflows/flutter-ci.yml';
  const clean = source(root, path);
  proof(t, 'flutter-workflow', () => run(root, 'bash', [repo + '/scripts/test-flutter-workflow-guards.sh', root]),
    () => put(root, path, clean.replace("channel: 'stable'", "channel: 'master'")),
    () => put(root, path, clean), /flutter-ci.yml: mutable Flutter master channel is forbidden/);
});
