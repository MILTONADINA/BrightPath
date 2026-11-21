#!/usr/bin/env node
/**
 * INV-TIME-003 — a calendar day spanning a read-modify-write MUST be resolved
 * once and carried through the write.
 *
 * The worked example in the clause is the Flutter attendance editor: the screen
 * resolved the tenant day when it loaded the roster and resolved it AGAIN when
 * it saved, so a teacher editing at 23:59 tenant time posted day D's unchanged
 * roster under D+1. Getting the timezone right (INV-TIME-001) does not make two
 * separate reads agree.
 *
 * This check reads the editor LIBRARY (the `attendance_marking_body.dart`
 * screen plus every `part` of it) and asserts the property that fix depends on:
 *
 *   1. the library declares at least MIN_LIBRARY_FILES files (a floor: a renamed
 *      or moved library must fail here rather than scan nothing and pass);
 *   2. the tenant day is resolved exactly ONCE in the whole library;
 *   3. that single resolution sits in the file that also captures the load
 *      result's day into a field (`$FIELD = result.calendarDay`) — the day that
 *      travels is the reader's day, not a fresh read;
 *   4. the captured field is referenced from at least MIN_CAPTURE_FILES distinct
 *      library files, so the write path consumes it instead of recomputing;
 *   5. no file in the library reads the device clock (`DateTime.now()`), which
 *      is the other way a "save" can silently re-resolve the day.
 *
 * A resolution on a line carrying `// justified:` is exempt, per the repository
 * convention, and the exemption must state why.
 *
 * Usage:
 *   node scripts/check-attendance-day-resolution.mjs
 *   node scripts/check-attendance-day-resolution.mjs --selftest
 *   node scripts/check-attendance-day-resolution.mjs --screens-dir <dir>
 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SCREENS_DIR = 'apps/flutter/lib/features/attendance/screens';
const LIBRARY_ENTRY = 'attendance_marking_body.dart';

/** A floor, not a scan: a moved or renamed library fails instead of passing. */
const MIN_LIBRARY_FILES = 4;
const MIN_CAPTURE_FILES = 3;

/** Every way this codebase reads the tenant calendar clock. */
const TENANT_CLOCK_READ = /\bref\s*\.\s*(?:read|watch)\s*\(\s*tenantClockProvider\s*\)/g;
const DEVICE_CLOCK_READ = /\bDateTime\s*\.\s*now\s*\(/g;
const PART_DIRECTIVE = /^\s*part\s+'([^']+)'\s*;\s*$/gm;
const CAPTURE_ASSIGNMENT = /\b([A-Za-z_$][\w$]*)\s*=\s*[\w.$]*\bcalendarDay\b/;

function readSource(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    throw new Error(
      `cannot read ${path}: ${error.message}. INV-TIME-003 asserts a property of the editor ` +
        'library; a missing file is a failure, never an empty pass (INV-VERIFY-010).',
    );
  }
}

/** The editor library: the entry screen plus every `part` it declares. */
export function libraryFiles(screensDir) {
  const entryPath = join(screensDir, LIBRARY_ENTRY);
  const entrySource = readSource(entryPath);
  const files = [{ name: LIBRARY_ENTRY, path: entryPath, source: entrySource }];
  for (const match of entrySource.matchAll(PART_DIRECTIVE)) {
    const name = match[1];
    files.push({ name, path: join(screensDir, name), source: readSource(join(screensDir, name)) });
  }
  return files;
}

function justifiedLines(source) {
  const lines = new Set();
  source.split('\n').forEach((line, index) => {
    if (line.includes('// justified:')) lines.add(index + 1);
  });
  return lines;
}

function lineOf(source, offset) {
  return source.slice(0, offset).split('\n').length;
}

/** Every non-exempt site, with file and line, for one source pattern. */
function sites(files, pattern) {
  const found = [];
  for (const file of files) {
    const exempt = justifiedLines(file.source);
    for (const match of file.source.matchAll(pattern)) {
      const line = lineOf(file.source, match.index ?? 0);
      if (exempt.has(line)) continue;
      found.push({ file: file.name, line, text: match[0] });
    }
  }
  return found;
}

export function inspect(files) {
  const clockReads = sites(files, TENANT_CLOCK_READ);
  const deviceReads = sites(files, DEVICE_CLOCK_READ);
  const captureFiles = files.filter((file) => CAPTURE_ASSIGNMENT.test(file.source));
  const captureField = captureFiles.length
    ? (CAPTURE_ASSIGNMENT.exec(captureFiles[0].source) ?? [])[1]
    : null;
  const captureReferences = captureField
    ? files.filter((file) => new RegExp(`\\b${captureField}\\b`).test(file.source)).map((f) => f.name)
    : [];
  const violations = [];

  if (files.length < MIN_LIBRARY_FILES) {
    violations.push(
      `scanned only ${files.length} editor library files (floor ${MIN_LIBRARY_FILES}); the ` +
        'library was moved or renamed and this check would certify nothing (INV-VERIFY-002)',
    );
  }
  if (clockReads.length !== 1) {
    violations.push(
      `the editor library resolves the tenant day ${clockReads.length} times ` +
        `(${clockReads.map((site) => `${site.file}:${site.line}`).join(', ') || 'none'}); ` +
        'INV-TIME-003 requires exactly one resolution carried through the write',
    );
  }
  if (captureFiles.length !== 1) {
    violations.push(
      `expected one file to capture the load result's day ("${captureField ?? 'none'}" ` +
        `assigned from result.calendarDay), found ${captureFiles.length}`,
    );
  }
  if (clockReads.length === 1 && captureFiles.length === 1 && clockReads[0].file !== captureFiles[0].name) {
    violations.push(
      `the tenant day is resolved in ${clockReads[0].file} but captured in ` +
        `${captureFiles[0].name}; the resolved day does not travel into the write path`,
    );
  }
  if (captureField && captureReferences.length < MIN_CAPTURE_FILES) {
    violations.push(
      `the captured day "${captureField}" is referenced in ${captureReferences.length} files ` +
        `(floor ${MIN_CAPTURE_FILES}); the write path does not consume it`,
    );
  }
  if (deviceReads.length > 0) {
    violations.push(
      `the editor library reads the device clock at ` +
        `${deviceReads.map((site) => `${site.file}:${site.line}`).join(', ')}; the tenant day ` +
        'must come from the tenant clock, not the device (INV-TIME-001/003)',
    );
  }
  return { clockReads, deviceReads, captureField, captureReferences, violations };
}

const COMPLIANT_BODY = `\
part 'attendance_marking_loader.dart';
part 'attendance_marking_save.dart';
part 'attendance_marking_conflict_refresh.dart';
import 'package:flutter/material.dart';

class _AttendanceMarkingBodyState extends State<AttendanceMarkingBody> {
  String? _loadedCalendarDay;
  String? get day => _loadedCalendarDay;
  String? get again => _loadedCalendarDay;
  @override
  Widget build(BuildContext context) => Text(day ?? '');
}
`;

const COMPLIANT_LOADER = `\
part of 'attendance_marking_body.dart';

extension _Loader on _AttendanceMarkingBodyState {
  Future<void> _load() async {
    final calendarDay = ref.read(tenantClockProvider).todayIso;
    final result = await loadRoster(calendarDay: calendarDay);
    setState(() {
      _loadedCalendarDay = result.calendarDay;
    });
  }
}
`;

const COMPLIANT_SAVE = `\
part of 'attendance_marking_body.dart';

extension _Save on _AttendanceMarkingBodyState {
  Future<void> _save() async {
    await saveAttendance(roster: _configured, attendance: _attendance);
  }
}
`;

const COMPLIANT_REFRESH = `\
part of 'attendance_marking_body.dart';

extension _Refresh on _AttendanceMarkingBodyState {
  Future<void> _reload() async {
    final day = _loadedCalendarDay;
    if (day == null) return;
    await loadRoster(calendarDay: day);
  }
}
`;

function library(root, contents) {
  mkdirSync(root, { recursive: true });
  for (const [name, source] of Object.entries(contents)) {
    writeFileSync(join(root, name), source, 'utf8');
  }
}

const HARDLY_CARRIED_REFRESH = `\
part of 'attendance_marking_body.dart';

extension _Refresh on _AttendanceMarkingBodyState {
  Future<void> _reload() async {
    await loadRoster(calendarDay: '2026-08-22');
  }
}
`;

const SELFTEST_CASES = [
  {
    name: 'a day resolved in the loader and carried through the save passes',
    contents: {
      'attendance_marking_body.dart': COMPLIANT_BODY,
      'attendance_marking_loader.dart': COMPLIANT_LOADER,
      'attendance_marking_save.dart': COMPLIANT_SAVE,
      'attendance_marking_conflict_refresh.dart': COMPLIANT_REFRESH,
    },
    expected: null,
  },
  {
    // The R120 defect verbatim: the saver resolves "today" a second time.
    name: 'a save path that re-resolves the tenant day is rejected',
    contents: {
      'attendance_marking_body.dart': COMPLIANT_BODY,
      'attendance_marking_loader.dart': COMPLIANT_LOADER,
      'attendance_marking_save.dart': COMPLIANT_SAVE.replace(
        'await saveAttendance(',
        'final today = ref.read(tenantClockProvider).todayIso;\n    await saveAttendance(date: today,',
      ),
      'attendance_marking_conflict_refresh.dart': COMPLIANT_REFRESH,
    },
    expected: /resolves the tenant day 2 times/,
  },
  {
    name: 'a library with no tenant-day resolution is rejected',
    contents: {
      'attendance_marking_body.dart': COMPLIANT_BODY,
      'attendance_marking_loader.dart': COMPLIANT_LOADER.replace(
        'final calendarDay = ref.read(tenantClockProvider).todayIso;',
        "final calendarDay = '2026-08-22';",
      ),
      'attendance_marking_save.dart': COMPLIANT_SAVE,
      'attendance_marking_conflict_refresh.dart': COMPLIANT_REFRESH,
    },
    expected: /resolves the tenant day 0 times/,
  },
  {
    name: 'a device-clock read in the editor is rejected',
    contents: {
      'attendance_marking_body.dart': COMPLIANT_BODY,
      'attendance_marking_loader.dart': COMPLIANT_LOADER,
      'attendance_marking_save.dart': COMPLIANT_SAVE.replace(
        'await saveAttendance(',
        'debugPrint(DateTime.now().toString());\n    await saveAttendance(',
      ),
      'attendance_marking_conflict_refresh.dart': COMPLIANT_REFRESH,
    },
    expected: /reads the device clock/,
  },
  {
    name: 'a captured day the write path never consumes is rejected',
    contents: {
      'attendance_marking_body.dart': COMPLIANT_BODY.replace(
        'String? get day => _loadedCalendarDay;\n  String? get again => _loadedCalendarDay;\n',
        "String? get day => '2026-08-22';\n  String? get again => '2026-08-22';\n",
      ),
      'attendance_marking_loader.dart': COMPLIANT_LOADER,
      'attendance_marking_save.dart': COMPLIANT_SAVE,
      'attendance_marking_conflict_refresh.dart': HARDLY_CARRIED_REFRESH,
    },
    expected: /is referenced in 2 files/,
  },
  {
    name: 'a moved or renamed library trips the file floor',
    contents: {
      'attendance_marking_body.dart': "part 'attendance_marking_loader.dart';\n",
      'attendance_marking_loader.dart': COMPLIANT_LOADER,
    },
    expected: /floor 4/,
  },
];

function runSelftest() {
  const scratch = mkdtempSync(join(tmpdir(), 'bp-inv-time-003-'));
  const failures = [];
  let passed = 0;
  try {
    for (const testCase of SELFTEST_CASES) {
      const root = join(scratch, testCase.name.replace(/[^a-z0-9]+/gi, '-'));
      library(root, testCase.contents);
      let violations;
      try {
        violations = inspect(libraryFiles(root)).violations;
      } catch (error) {
        violations = [error.message];
      }
      const text = violations.join('\n');
      if (testCase.expected === null) {
        if (violations.length > 0) failures.push(`${testCase.name}: ${text}`);
        else passed += 1;
        continue;
      }
      if (!testCase.expected.test(text)) {
        failures.push(`${testCase.name}: expected ${testCase.expected} — got "${text || 'no violation'}"`);
      } else {
        passed += 1;
      }
    }
    const missingRoot = join(scratch, 'absent-library');
    mkdirSync(missingRoot, { recursive: true });
    if (!/cannot read/.test(singleFailure(() => inspect(libraryFiles(missingRoot))))) {
      failures.push('an absent editor library did not fail closed');
    } else {
      passed += 1;
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  if (failures.length > 0) {
    console.log(`FAIL: INV-TIME-003 self-test (${failures.length} case(s))`);
    for (const failure of failures) console.log(`  ${failure}`);
    return 1;
  }
  console.log(
    `PASS: INV-TIME-003 self-test — ${passed} cases (re-resolution, absent clock, device clock, ` +
      'uncarried capture, file floor, absent library) all behave',
  );
  return 0;
}

function singleFailure(evaluate) {
  try {
    const result = evaluate();
    return (result.violations ?? []).join('\n') || 'no violation';
  } catch (error) {
    return error.message;
  }
}

function main(argv) {
  if (argv.includes('--selftest')) return runSelftest();
  const flag = argv.indexOf('--screens-dir');
  const screensDir = flag >= 0 && argv[flag + 1] ? resolve(argv[flag + 1]) : join(REPO_ROOT, DEFAULT_SCREENS_DIR);
  let files;
  try {
    files = libraryFiles(screensDir);
  } catch (error) {
    console.log(`FAIL: ${error.message}`);
    return 1;
  }
  const result = inspect(files);
  if (result.violations.length > 0) {
    console.log('FAIL: INV-TIME-003 — the attendance editor does not resolve the day once');
    for (const violation of result.violations) console.log(`  ${violation}`);
    return 1;
  }
  console.log(
    `PASS: INV-TIME-003 — ${files.length} editor library files; 1 tenant-day resolution in ` +
      `${result.clockReads[0].file}:${result.clockReads[0].line}, captured as ` +
      `"${result.captureField}" and referenced in ${result.captureReferences.length} files`,
  );
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}

export { COMPLIANT_BODY, COMPLIANT_LOADER, COMPLIANT_SAVE, SELFTEST_CASES };
