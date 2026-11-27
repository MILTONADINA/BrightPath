#!/usr/bin/env node
/**
 * INV-SEC-021 — Flutter uses fail-closed platform TLS in every build.
 *
 * Until a separately accepted mobile transport-trust ADR is evidenced, the
 * application has no certificate override, custom socket/factory, extra trust
 * root, cleartext endpoint, or runtime pin activation path. Pure SPKI parsing
 * utilities may remain inert for future design work.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const FLUTTER_LIB = "apps/flutter/lib";
const API_CLIENT = `${FLUTTER_LIB}/core/api/api_client.dart`;
const API_ENDPOINT = `${FLUTTER_LIB}/core/api/api_endpoint.dart`;
const CONNECTIVITY_MONITOR =
  `${FLUTTER_LIB}/core/offline/connectivity_monitor.dart`;
const ANDROID_CONFIG =
  "apps/flutter/android/app/src/main/res/xml/network_security_config.xml";
const ANDROID_MANIFEST =
  "apps/flutter/android/app/src/main/AndroidManifest.xml";
const IOS_INFO = "apps/flutter/ios/Runner/Info.plist";
export const MINIMUM_DART_FILES = 380;

const forbiddenDart = [
  ["certificate acceptance callback", /\bbadCertificateCallback\b/],
  ["socket certificate acceptance callback", /\bonBadCertificate\b/],
  ["process-wide HTTP override", /\bHttpOverrides\b/],
  ["application trust-store construction", /\bSecurityContext\b/],
  ["application-supplied HttpClient factory", /\bcreateHttpClient\b/],
  ["application-supplied socket factory", /\bconnectionFactory\b/],
  ["application-added trust certificate", /\bsetTrustedCertificates(?:Bytes)?\b/],
  ["trust store without platform roots", /\bwithTrustedRoots\s*:\s*false\b/],
  ["unapproved pinning build switch", /\bENABLE_CERT_PINNING\b/],
  ["unapproved runtime pinner", /\bCertificatePinner\b/],
  ["custom Dio IO adapter configuration", /package:dio\/io\.dart/],
  ["cleartext URL literal", /["']http:\/\//],
];

const forbiddenAndroid = [
  ["cleartext traffic exception", /cleartextTrafficPermitted\s*=\s*["']true["']/],
  ["application-wide cleartext traffic", /usesCleartextTraffic\s*=\s*["']true["']/],
  ["debug trust override", /<debug-overrides\b/],
  ["user-added CA trust anchor", /<certificates\s+src\s*=\s*["']user["']/],
  ["unapproved Android pin set", /<pin-set\b/],
];

const forbiddenAndroidNative = [
  ["custom Android trust manager", /\bX509TrustManager\b|\bTrustManagerFactory\b/],
  ["custom Android hostname verifier", /\bHostnameVerifier\b|\bsetDefaultHostnameVerifier\b|\bsetHostnameVerifier\b/],
  ["custom Android TLS context", /\bSSLContext\b|\bSSLSocketFactory\b/],
  ["custom Android server-trust decision", /\bcheckServerTrusted\b/],
  ["unapproved native Android pinner", /\bCertificatePinner\b/],
];

const forbiddenIos = [
  ["arbitrary iOS transport load", /NSAllowsArbitraryLoads/],
  ["insecure iOS exception", /NSExceptionAllowsInsecureHTTPLoads/],
  ["temporary insecure iOS exception", /NSTemporaryExceptionAllowsInsecureHTTPLoads/],
  ["local-network ATS exception", /NSAllowsLocalNetworking/],
  ["unapproved iOS pin declaration", /NSPinnedDomains|NSPinnedCAIdentities|NSPinnedLeafIdentities/],
];

const forbiddenIosNative = [
  ["custom iOS server-trust challenge", /didReceiveChallenge|NSURLAuthenticationMethodServerTrust/],
  ["custom iOS trust evaluation", /\bSecTrustEvaluate(?:WithError)?\b|\bSecTrustSetAnchorCertificates\b/],
  ["custom iOS server-trust access", /\bserverTrust\b/],
];

function lineOf(source, index) {
  return source.slice(0, index).split("\n").length;
}

function matches(pathname, source, rules, problems) {
  for (const [label, pattern] of rules) {
    const match = pattern.exec(source);
    pattern.lastIndex = 0;
    if (match) {
      problems.push(`${pathname}:${lineOf(source, match.index)}: ${label}`);
    }
  }
}

/**
 * Gate steps write git-ignored, tool-generated symlinks into the tree (Flutter
 * `ios/Flutter/ephemeral/Packages/.packages/*` point into the pub cache). They
 * are not source, are never followed, and cannot be a committed trust path, so
 * they do not trip the refusal. A symbolic link git does NOT ignore is still
 * refused, and an unanswerable ignore query fails closed.
 */
function isGitIgnored(relative, root) {
  const result = spawnSync(
    "git",
    ["-C", root, "check-ignore", "-q", "--", relative],
    { stdio: "ignore" },
  );
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  throw new Error(
    `transport-trust scan cannot determine whether symbolic link is ignored: ${relative}`,
  );
}

export function walk(directory, output = [], root = REPOSITORY_ROOT) {
  const absolute = path.join(root, directory);
  if (!existsSync(absolute)) return output;
  for (const entry of readdirSync(absolute, { withFileTypes: true })) {
    if (
      entry.isDirectory() &&
      [".gradle", ".symlinks", "Pods", "build"].includes(entry.name)
    ) {
      continue;
    }
    const relative = path.posix.join(directory, entry.name);
    const candidate = path.join(root, relative);
    if (entry.isSymbolicLink() || lstatSync(candidate).isSymbolicLink()) {
      if (isGitIgnored(relative, root)) continue;
      throw new Error(`transport-trust scan refuses symbolic link: ${relative}`);
    }
    if (entry.isDirectory()) walk(relative, output, root);
    else if (entry.isFile()) output.push(relative);
  }
  return output;
}

export function transportTrustProblems(files, { minimumDartFiles = 1 } = {}) {
  const problems = [];
  const required = [
    API_CLIENT,
    API_ENDPOINT,
    CONNECTIVITY_MONITOR,
    ANDROID_CONFIG,
    ANDROID_MANIFEST,
    IOS_INFO,
  ];
  for (const pathname of required) {
    if (!files.has(pathname)) problems.push(`${pathname}: required policy input is missing`);
  }

  const dartFiles = [...files.keys()].filter(
    (pathname) => pathname.startsWith(`${FLUTTER_LIB}/`) && pathname.endsWith(".dart"),
  );
  if (dartFiles.length < minimumDartFiles) {
    problems.push(
      `${FLUTTER_LIB}: scanned ${dartFiles.length} Dart files; floor is ${minimumDartFiles}`,
    );
  }

  for (const pathname of dartFiles) {
    const source = files.get(pathname);
    matches(pathname, source, forbiddenDart, problems);
    if (
      /(?:^|\/)pinned_connection\.dart$|(?:^|\/)certificate_pinner\.dart$/.test(
        pathname,
      )
    ) {
      problems.push(`${pathname}: unapproved runtime transport/pinner entry point`);
    }
    if (
      pathname !== `${FLUTTER_LIB}/core/security/pin_evaluator.dart` &&
      /pin_evaluator\.dart["']/.test(source)
    ) {
      problems.push(`${pathname}: inert SPKI evaluator imported into runtime code`);
    }
  }

  const apiClient = files.get(API_CLIENT) ?? "";
  if (!/baseUrl\s*:\s*configuredApiBaseUrl\(\)/.test(apiClient)) {
    problems.push(`${API_CLIENT}: Dio baseUrl is not supplied by configuredApiBaseUrl()`);
  }
  const endpoint = files.get(API_ENDPOINT) ?? "";
  if (!/uri\.scheme\s*!=\s*["']https["']/.test(endpoint)) {
    problems.push(`${API_ENDPOINT}: runtime endpoint validation does not require HTTPS`);
  }
  if (
    !/String\s+configuredApiBaseUrl\s*\(\s*\)[\s\S]{0,600}return\s+requireTrustedHttpsEndpoint\s*\(/.test(
      endpoint,
    )
  ) {
    problems.push(
      `${API_ENDPOINT}: configured API value does not pass through the HTTPS validator`,
    );
  }
  const connectivity = files.get(CONNECTIVITY_MONITOR) ?? "";
  if (!/configuredApiBaseUrl\s*\(/.test(connectivity)) {
    problems.push(
      `${CONNECTIVITY_MONITOR}: health probe does not share the canonical endpoint validator`,
    );
  }

  const androidFiles = [...files.entries()].filter(
    ([pathname]) =>
      pathname.startsWith("apps/flutter/android/app/src/") &&
      pathname.endsWith(".xml"),
  );
  for (const [pathname, source] of androidFiles) {
    matches(pathname, source, forbiddenAndroid, problems);
  }
  for (const [pathname, source] of files.entries()) {
    if (
      pathname.startsWith("apps/flutter/android/") &&
      /\.(?:java|kt|kts|gradle)$/.test(pathname)
    ) {
      matches(pathname, source, forbiddenAndroidNative, problems);
    }
  }
  const androidConfig = files.get(ANDROID_CONFIG) ?? "";
  if (!/cleartextTrafficPermitted\s*=\s*["']false["']/.test(androidConfig)) {
    problems.push(`${ANDROID_CONFIG}: fail-closed base cleartext policy is missing`);
  }
  if (!/<certificates\s+src\s*=\s*["']system["']\s*\/>/.test(androidConfig)) {
    problems.push(`${ANDROID_CONFIG}: system trust anchor is not explicit`);
  }
  const androidManifest = files.get(ANDROID_MANIFEST) ?? "";
  if (!/android:networkSecurityConfig\s*=\s*["']@xml\/network_security_config["']/.test(androidManifest)) {
    problems.push(`${ANDROID_MANIFEST}: canonical network security policy is not wired`);
  }

  for (const [pathname, source] of files.entries()) {
    if (
      pathname.startsWith("apps/flutter/ios/") &&
      !pathname.includes("/Pods/") &&
      (pathname.endsWith(".plist") || pathname.endsWith("project.pbxproj"))
    ) {
      matches(pathname, source, forbiddenIos, problems);
    }
    if (
      pathname.startsWith("apps/flutter/ios/") &&
      !pathname.includes("/Pods/") &&
      /\.(?:swift|m|mm|h)$/.test(pathname)
    ) {
      matches(pathname, source, forbiddenIosNative, problems);
    }
  }

  return [...new Set(problems)].sort();
}

function canonicalFixture() {
  return new Map([
    [API_CLIENT, "final dio = Dio(BaseOptions(baseUrl: configuredApiBaseUrl()));"],
    [
      API_ENDPOINT,
      "String configuredApiBaseUrl() { final value = 'https://api.example'; return requireTrustedHttpsEndpoint(value); }\nfinal uri = Uri.parse(value); if (uri.scheme != 'https') throw StateError('TLS');",
    ],
    [CONNECTIVITY_MONITOR, "final base = configuredApiBaseUrl();"],
    [
      ANDROID_CONFIG,
      '<base-config cleartextTrafficPermitted="false"><trust-anchors><certificates src="system" /></trust-anchors></base-config>',
    ],
    [
      ANDROID_MANIFEST,
      '<application android:networkSecurityConfig="@xml/network_security_config" />',
    ],
    [IOS_INFO, "<plist><dict></dict></plist>"],
  ]);
}

export function selftest() {
  const clean = canonicalFixture();
  assert.deepEqual(transportTrustProblems(clean), []);

  const mutations = [
    [API_CLIENT, "client.badCertificateCallback = (_, __, ___) => true;", "certificate acceptance callback"],
    [API_CLIENT, "SecureSocket.connect(host, 443, onBadCertificate: (_) => true);", "socket certificate acceptance callback"],
    [API_CLIENT, "HttpOverrides.global = TrustEverything();", "process-wide HTTP override"],
    [API_CLIENT, "final context = SecurityContext(withTrustedRoots: false);", "application trust-store construction"],
    [API_CLIENT, "adapter.createHttpClient = () => HttpClient();", "application-supplied HttpClient factory"],
    [API_CLIENT, "client.connectionFactory = connect;", "application-supplied socket factory"],
    [API_CLIENT, "const enabled = bool.fromEnvironment('ENABLE_CERT_PINNING');", "unapproved pinning build switch"],
    [API_CLIENT, "import 'package:dio/io.dart';", "custom Dio IO adapter configuration"],
    [API_CLIENT, "const endpoint = 'http://localhost:3000';", "cleartext URL literal"],
    [ANDROID_CONFIG, '<debug-overrides></debug-overrides>', "debug trust override"],
    [ANDROID_CONFIG, '<certificates src="user" />', "user-added CA trust anchor"],
    [ANDROID_CONFIG, '<domain-config cleartextTrafficPermitted="true" />', "cleartext traffic exception"],
    [IOS_INFO, "<key>NSAllowsArbitraryLoads</key><true/>", "arbitrary iOS transport load"],
    [IOS_INFO, "<key>NSPinnedDomains</key><dict/>", "unapproved iOS pin declaration"],
    [
      "apps/flutter/android/app/src/main/kotlin/example/MainActivity.kt",
      "val verifier = HostnameVerifier { _, _ -> true }",
      "custom Android hostname verifier",
    ],
    [
      "apps/flutter/ios/Runner/AppDelegate.swift",
      "func urlSession(didReceiveChallenge challenge: URLAuthenticationChallenge) {}",
      "custom iOS server-trust challenge",
    ],
    [
      API_ENDPOINT,
      "String configuredApiBaseUrl() => buildValue;\nfinal uri = Uri.parse(value); if (uri.scheme != 'https') throw StateError('TLS');",
      "configured API value does not pass through the HTTPS validator",
      true,
    ],
  ];
  for (const [pathname, mutation, expected, replace = false] of mutations) {
    const fixture = canonicalFixture();
    fixture.set(
      pathname,
      replace ? mutation : `${fixture.get(pathname)}\n${mutation}`,
    );
    assert.ok(
      transportTrustProblems(fixture).some((problem) => problem.includes(expected)),
      `mutation did not fail for ${expected}`,
    );
  }

  const missing = canonicalFixture();
  missing.delete(ANDROID_CONFIG);
  assert.ok(
    transportTrustProblems(missing).some((problem) =>
      problem.includes("required policy input is missing"),
    ),
  );
  assert.ok(
    transportTrustProblems(canonicalFixture(), { minimumDartFiles: 4 }).some(
      (problem) => problem.includes("scanned 3"),
    ),
  );
}

// Floors on the gate's own filtered file sets: walk() returns [] for a missing
// directory, so a renamed android/ios tree must fail here, not pass empty.
export const MINIMUM_ANDROID_FILES = 10;
export const MINIMUM_IOS_FILES = 8;
export const TREE_FLOORS = [
  [FLUTTER_LIB, MINIMUM_DART_FILES],
  ["apps/flutter/android", MINIMUM_ANDROID_FILES],
  ["apps/flutter/ios", MINIMUM_IOS_FILES],
];

export function treeFloorProblems(files, floors = TREE_FLOORS) {
  const problems = [];
  for (const [directory, minimum] of floors) {
    const count = [...files.keys()].filter((pathname) =>
      pathname.startsWith(`${directory}/`),
    ).length;
    if (count < minimum) {
      problems.push(`${directory}: walked ${count} files; floor is ${minimum}`);
    }
  }
  return problems;
}

export function diskFiles(root = REPOSITORY_ROOT) {
  const selected = [
    ...walk(FLUTTER_LIB, [], root).filter((pathname) => pathname.endsWith(".dart")),
    ...walk("apps/flutter/android", [], root).filter((pathname) =>
      /\.(?:xml|java|kt|kts|gradle)$/.test(pathname),
    ),
    ...walk("apps/flutter/ios", [], root).filter(
      (pathname) =>
        !pathname.includes("/Pods/") &&
        (/\.(?:plist|swift|m|mm|h)$/.test(pathname) ||
          pathname.endsWith("project.pbxproj")),
    ),
  ];
  const files = new Map();
  for (const pathname of [...new Set(selected)].sort()) {
    files.set(pathname, readFileSync(path.join(root, pathname), "utf8"));
  }
  return files;
}

function main() {
  if (process.argv.includes("--selftest")) {
    selftest();
    console.log("PASS: Flutter transport-trust checker selftest");
    return;
  }
  const files = diskFiles();
  const problems = [
    ...treeFloorProblems(files),
    ...transportTrustProblems(files, {
      minimumDartFiles: MINIMUM_DART_FILES,
    }),
  ];
  if (problems.length > 0) {
    console.error("FAIL: Flutter transport trust is not fail-closed:");
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
    return;
  }
  const dartCount = [...files.keys()].filter(
    (pathname) => pathname.startsWith(`${FLUTTER_LIB}/`) && pathname.endsWith(".dart"),
  ).length;
  console.log(
    `PASS: Flutter uses platform TLS only (${dartCount} Dart files plus Android/iOS policy inputs)`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
