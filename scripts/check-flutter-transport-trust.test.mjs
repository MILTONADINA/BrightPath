import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import {
  selftest,
  transportTrustProblems,
  walk,
} from "./check-flutter-transport-trust.mjs";

const client = "apps/flutter/lib/core/api/api_client.dart";
const endpoint = "apps/flutter/lib/core/api/api_endpoint.dart";
const monitor = "apps/flutter/lib/core/offline/connectivity_monitor.dart";
const androidConfig =
  "apps/flutter/android/app/src/main/res/xml/network_security_config.xml";
const androidManifest =
  "apps/flutter/android/app/src/main/AndroidManifest.xml";
const iosInfo = "apps/flutter/ios/Runner/Info.plist";

function fixture() {
  return new Map([
    [client, "Dio(BaseOptions(baseUrl: configuredApiBaseUrl()));"],
    [
      endpoint,
      "String configuredApiBaseUrl() { return requireTrustedHttpsEndpoint(value); }\nif (uri.scheme != 'https') throw StateError('TLS');",
    ],
    [monitor, "configuredApiBaseUrl();"],
    [
      androidConfig,
      '<base-config cleartextTrafficPermitted="false"><certificates src="system" /></base-config>',
    ],
    [
      androidManifest,
      '<application android:networkSecurityConfig="@xml/network_security_config" />',
    ],
    [iosInfo, "<plist><dict/></plist>"],
  ]);
}

test("embedded mutation suite passes", () => selftest());

test("canonical platform-only fixture passes", () => {
  assert.deepEqual(transportTrustProblems(fixture()), []);
});

const mutations = [
  [client, "badCertificateCallback", "certificate acceptance callback"],
  [client, "onBadCertificate", "socket certificate acceptance callback"],
  [client, "HttpOverrides", "process-wide HTTP override"],
  [client, "SecurityContext()", "application trust-store construction"],
  [client, "createHttpClient", "application-supplied HttpClient factory"],
  [client, "connectionFactory", "application-supplied socket factory"],
  [client, "'http://localhost'", "cleartext URL literal"],
  [client, "ENABLE_CERT_PINNING", "unapproved pinning build switch"],
  [androidConfig, '<certificates src="user" />', "user-added CA trust anchor"],
  [androidConfig, '<pin-set expiration="2099-01-01" />', "unapproved Android pin set"],
  [iosInfo, "NSExceptionAllowsInsecureHTTPLoads", "insecure iOS exception"],
  [iosInfo, "NSPinnedCAIdentities", "unapproved iOS pin declaration"],
  [
    "apps/flutter/android/app/src/main/kotlin/example/MainActivity.kt",
    "class Unsafe : X509TrustManager",
    "custom Android trust manager",
  ],
  [
    "apps/flutter/ios/Runner/AppDelegate.swift",
    "let trust = challenge.protectionSpace.serverTrust",
    "custom iOS server-trust access",
  ],
];

for (const [pathname, source, expected] of mutations) {
  test(`rejects ${expected}`, () => {
    const files = fixture();
    files.set(pathname, `${files.get(pathname)}\n${source}`);
    assert.ok(
      transportTrustProblems(files).some((problem) => problem.includes(expected)),
    );
  });
}

test("rejects a missing required input", () => {
  const files = fixture();
  files.delete(iosInfo);
  assert.ok(
    transportTrustProblems(files).some((problem) =>
      problem.includes("required policy input is missing"),
    ),
  );
});

test("rejects a configured endpoint that bypasses its validator", () => {
  const bypass =
    "String configuredApiBaseUrl() => buildValue;\nif (uri.scheme != 'https') throw StateError('TLS');";
  const expected = "configured API value does not pass through the HTTPS validator";
  const files = fixture();
  files.set(endpoint, bypass);
  assert.ok(
    transportTrustProblems(files).some((problem) => problem.includes(expected)),
  );
});

test("rejects a vacuous Dart walk", () => {
  assert.ok(
    transportTrustProblems(fixture(), { minimumDartFiles: 4 }).some((problem) =>
      problem.includes("scanned 3"),
    ),
  );
});

function symlinkTree(ignoreRule) {
  const root = mkdtempSync(path.join(tmpdir(), "bp-transport-walk-"));
  assert.equal(spawnSync("git", ["init", "-q", root]).status, 0);
  const ios = path.join(root, "apps/flutter/ios");
  mkdirSync(path.join(ios, "Flutter/ephemeral/Packages/.packages"), {
    recursive: true,
  });
  writeFileSync(path.join(ios, "Runner.swift"), "// source\n");
  writeFileSync(path.join(root, ".gitignore"), ignoreRule);
  symlinkSync(
    root,
    path.join(ios, "Flutter/ephemeral/Packages/.packages/app_links-7.2.1"),
  );
  return root;
}

test("a git-ignored generated symbolic link is skipped, not followed", () => {
  const root = symlinkTree("apps/flutter/ios/Flutter/ephemeral/\n");
  try {
    assert.deepEqual(walk("apps/flutter/ios", [], root), [
      "apps/flutter/ios/Runner.swift",
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a symbolic link git does not ignore is still refused", () => {
  const root = symlinkTree("# nothing ignored\n");
  try {
    assert.throws(
      () => walk("apps/flutter/ios", [], root),
      /transport-trust scan refuses symbolic link: .*app_links-7\.2\.1/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// Floors for the real source trees: walk() returns [] for a missing directory,
// so a renamed tree must fail here instead of passing on an empty corpus.
const MIN_FLUTTER_LIB_FILES = 380;
const MIN_FLUTTER_ANDROID_FILES = 20;
const MIN_FLUTTER_IOS_FILES = 40;

function floorProblems(floors, root) {
  const problems = [];
  for (const [directory, minimum] of floors) {
    const files = walk(directory, [], root);
    if (files.length < minimum) {
      problems.push(`${directory}: walked ${files.length} files; floor is ${minimum}`);
    }
  }
  return problems;
}

const FLUTTER_FLOORS = [
  ["apps/flutter/lib", MIN_FLUTTER_LIB_FILES],
  ["apps/flutter/android", MIN_FLUTTER_ANDROID_FILES],
  ["apps/flutter/ios", MIN_FLUTTER_IOS_FILES],
];

test("the real Flutter trees walk a non-empty corpus", () => {
  assert.deepEqual(floorProblems(FLUTTER_FLOORS, undefined), []);
});

test("the floor check reports an empty or missing tree with the floor message", () => {
  const root = mkdtempSync(path.join(tmpdir(), "bp-flutter-floor-"));
  try {
    mkdirSync(path.join(root, "apps/flutter/lib"), { recursive: true });
    assert.deepEqual(floorProblems(FLUTTER_FLOORS, root), [
      `apps/flutter/lib: walked 0 files; floor is ${MIN_FLUTTER_LIB_FILES}`,
      `apps/flutter/android: walked 0 files; floor is ${MIN_FLUTTER_ANDROID_FILES}`,
      `apps/flutter/ios: walked 0 files; floor is ${MIN_FLUTTER_IOS_FILES}`,
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
