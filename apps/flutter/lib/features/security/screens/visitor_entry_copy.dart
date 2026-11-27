/// Visitor Entry copy (feature 33). No string says a visitor is cleared,
/// admitted or that access control is complete (FR-008, FR-014).
class VisitorEntryCopy {
  static const title = 'Visitor entry';
  static const notAccess =
      'Recording a visitor does not grant entry, open a door or replace the '
      "school's physical entry check.";
  static const recorded = 'Visitor entry recorded.';
  static const identityRequired =
      "The school's entry procedure needs the extra field shown below.";
  static const fieldNotPermitted =
      "The school's entry procedure does not collect that field. It was "
      'removed.';
  static const unconfigured =
      'This school has no visitor entry procedure set up, so nothing was '
      "recorded. Follow the school's manual visitor procedure.";
  static const unavailable =
      'The entry was not recorded because the server is unavailable. Use the '
      "school's paper visitor register and follow the manual procedure.";
  static const onlineOnly =
      'Visitor entries are recorded online only and are never saved on this '
      'device.';
  static const procedureHelper = "Required by the school's entry procedure";

  static String refused(String? code) =>
      code == null || code.contains('NOT_FOUND') || code.contains('CAPABILITY')
      ? 'You do not have access'
      : 'The entry was not recorded. Check the details and try again.';
}
