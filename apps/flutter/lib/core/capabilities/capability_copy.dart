import 'capability_projection.dart';

/// User-facing copy for capability admission (feature 41 UX content).
///
/// Text carries every state; colour and icon are decorative. The disabled
/// headline is the spec's verbatim copy. No string names a role or claims a
/// retry will help when it will not.

const capabilityDisabledHeadline =
    "This is not available in your school's release.";

/// Body text for the explanation screen, by denial reason code.
String capabilityDenialBody(String? reason) {
  switch (reason) {
    case CapabilityReasonCodes.loading:
      return 'We are still checking what your school has turned on. '
          'This page opens by itself if it is available.';
    case 'projection_stale':
      return 'What your school has turned on was last checked too long ago. '
          'This page opens by itself once it is checked again.';
    case 'projection_unavailable':
    case 'projection_incomplete':
    case 'projection_other_principal':
      return 'We could not confirm what your school has turned on, so only '
          'Home is shown for now.';
    case CapabilityReasonCodes.authorityUnavailable:
      return "Your school's release has not been confirmed yet, so only "
          'Home is shown.';
    default:
      return 'Your school has not turned this on for the app. Nothing was '
          'changed.';
  }
}

/// One-line notice shown above the shell while the projection cannot admit
/// anything; null when it is usable (no notice needed).
String? capabilityNoticeText(CapabilityUsability usability) {
  switch (usability) {
    case CapabilityUsability.usable:
      return null;
    case CapabilityUsability.loading:
      return 'Checking what your school has turned on. Only Home is shown '
          'until this finishes.';
    case CapabilityUsability.stale:
      return 'What your school has turned on needs checking again. Only Home '
          'is shown until then.';
    case CapabilityUsability.authorityUnavailable:
      return "Your school's release has not been confirmed yet. Only Home is "
          'shown.';
    case CapabilityUsability.unavailable:
    case CapabilityUsability.incomplete:
    case CapabilityUsability.otherPrincipal:
      return 'Could not confirm what your school has turned on. Only Home is '
          'shown.';
  }
}
