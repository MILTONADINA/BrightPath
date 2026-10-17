import assert from "node:assert/strict";
import { test } from "node:test";

import {
  selftest,
  transportTrustProblems,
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
