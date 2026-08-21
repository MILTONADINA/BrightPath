/// An empty roster cannot produce a write. Failing before the online batch loop
/// prevents a malformed roster response from looking like a successful save.
String? attendanceSaveRosterError(int studentCount) => studentCount == 0
    ? 'No students are available to mark. Reload this class before saving.'
    : null;
