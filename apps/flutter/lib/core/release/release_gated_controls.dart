import 'package:flutter/widgets.dart';

/// Feature 93 US-93.2 / FR-003 / FR-004 (`BP-BLUEPRINT-0488-001`), native half.
///
/// A native auth control (account, identity link, passkey, sign-up) is shown
/// only when its exact release-catalogue operation is enabled by the active
/// native release profile. A disabled control is omitted entirely: it is not
/// rendered, not greyed out, not focusable and not announced.
///
/// The catalogue ids mirror
/// `backend/src/subscriptions/release/release-operation-catalogue.ts`
/// (group ACCOUNT_IDENTITY). No environment variable, feature flag, plan
/// string or role label is read here; only the closed const sets below.

/// Native auth operations that exist in the backend release catalogue.
/// An id not listed here can never be enabled (for example passkey or
/// sign-up, which have no catalogue row yet).
const Set<String> kNativeAuthCatalogueOperationIds = <String>{
  'account.identity.link',
};

/// Enabled native auth operations. Empty because no native release profile is
/// approved (the native profile stays disabled until OWNER-NATIVE-SECURITY-001
/// and the session-custody ADR are decided and proved).
const Set<String> kEnabledNativeAuthOperationIds = <String>{};

/// True only for an exact catalogue id that the profile enables.
bool isNativeAuthOperationEnabled(
  String operationId, {
  Set<String> enabledOperations = kEnabledNativeAuthOperationIds,
}) {
  return kNativeAuthCatalogueOperationIds.contains(operationId) &&
      enabledOperations.contains(operationId);
}

/// Returns `[build()]` when [operationId] is enabled, otherwise an empty list,
/// so callers spread it into `children` and leave no placeholder behind.
List<Widget> releaseGatedControls(
  String operationId,
  Widget Function() build, {
  Set<String> enabledOperations = kEnabledNativeAuthOperationIds,
}) {
  if (!isNativeAuthOperationEnabled(
    operationId,
    enabledOperations: enabledOperations,
  )) {
    return const <Widget>[];
  }
  return <Widget>[build()];
}

/// Widget form of [releaseGatedControls] for single-child slots. When the
/// operation is not enabled it builds a zero-size box with no semantics and
/// never builds [builder], so the control is absent rather than disabled.
class ReleaseGatedControl extends StatelessWidget {
  const ReleaseGatedControl({
    required this.operationId,
    required this.builder,
    this.enabledOperations = kEnabledNativeAuthOperationIds,
    super.key,
  });

  final String operationId;
  final WidgetBuilder builder;
  final Set<String> enabledOperations;

  @override
  Widget build(BuildContext context) {
    if (!isNativeAuthOperationEnabled(
      operationId,
      enabledOperations: enabledOperations,
    )) {
      return const ExcludeSemantics(child: SizedBox.shrink());
    }
    return builder(context);
  }
}
