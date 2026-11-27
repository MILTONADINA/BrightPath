import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

/// ADR-012 D1 / OWNER-PROVIDER-001: is a push provider admitted for this build?
///
/// The first release profile admits "no payment, SMS, WhatsApp or push
/// provider" (OWNER-PROVIDER-001, decided 2026-10-07). Firebase is the push
/// SDK, and initialising it makes Firebase Installations persist its own
/// installation auth token (a JWT) in the app sandbox, which D1 forbids. So no
/// Firebase component may start unless a profile admits push.
///
/// Same deny-by-default shape as `native_custody_activation.dart`: the build
/// carries a profile value, and only a value in the closed approved set below
/// admits push. Nothing is approved today, so no build - debug, profile or
/// release - initialises Firebase. No runtime input (server flag, preference,
/// deep link) can admit push. The manifest/plist disable Firebase's own
/// automatic start-up, so this gate is the only way Firebase starts.

/// Build-time define carrying the release-profile value for push.
const pushProviderProfileDefine = 'BP_PUSH_PROVIDER_PROFILE';

/// Profile values that admit the push provider. Adding one is a reviewed code
/// change tied to an owner decision admitting push and re-proved by ADR-012
/// D1; OWNER-PROVIDER-001 admits none.
const Set<String> approvedPushProviderProfiles = <String>{};

const _buildPushProfileValue = String.fromEnvironment(
  pushProviderProfileDefine,
);

@immutable
class PushProviderAdmission {
  const PushProviderAdmission._({required this.admitted});

  /// Pure evaluation so the decision is testable without build defines.
  factory PushProviderAdmission.evaluate({
    required String profileValue,
    Set<String> approvedProfiles = approvedPushProviderProfiles,
  }) {
    final value = profileValue.trim();
    return PushProviderAdmission._(
      admitted: value.isNotEmpty && approvedProfiles.contains(value),
    );
  }

  /// The explicit default: push not admitted.
  static const notAdmitted = PushProviderAdmission._(admitted: false);

  /// Test-only admitted state; production code never constructs it.
  @visibleForTesting
  static const admittedForTesting = PushProviderAdmission._(admitted: true);

  /// The decision for this build, from compile-time defines only.
  static final PushProviderAdmission current = PushProviderAdmission.evaluate(
    profileValue: _buildPushProfileValue,
  );

  final bool admitted;
}

/// The single entry to Firebase for every push code path.
class PushProviderGate {
  const PushProviderGate._();

  static PushProviderAdmission _admission = PushProviderAdmission.current;
  static Future<void> Function() _initializer = _initializeFirebase;

  static Future<void> _initializeFirebase() => Firebase.initializeApp();

  /// False: registration, token refresh, unregister and message handlers are
  /// inert and touch no Firebase API.
  static bool get admitted => _admission.admitted;

  /// Starts Firebase only when push is admitted; returns whether it ran.
  /// Initialisation errors propagate to the caller, as before the gate.
  static Future<bool> initializeFirebase() async {
    if (!admitted) return false;
    await _initializer();
    return true;
  }

  @visibleForTesting
  static void overrideForTesting({
    required PushProviderAdmission admission,
    Future<void> Function()? initializer,
  }) {
    _admission = admission;
    if (initializer != null) _initializer = initializer;
  }

  @visibleForTesting
  static void resetForTesting() {
    _admission = PushProviderAdmission.current;
    _initializer = _initializeFirebase;
  }
}
