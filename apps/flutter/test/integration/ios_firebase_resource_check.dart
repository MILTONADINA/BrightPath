import 'dart:io';

/// ADR-012 D1 / OWNER-PROVIDER-001: while PushProviderAdmission.current is not
/// admitted, the iOS build must not carry Firebase's client configuration:
/// no GoogleService-Info.plist file under ios/ and no reference to it in the
/// Xcode project (a Resources build-phase entry bundles it into the app).
const firebaseIosConfigName = 'GoogleService-Info.plist';

/// Problems found under [iosDir] (the `ios` directory). Empty when push is
/// admitted: an admitted profile owns the plist and its Resources entry.
List<String> firebaseIosResourceProblems(
  Directory iosDir, {
  required bool pushAdmitted,
}) {
  if (pushAdmitted) return const [];
  final problems = <String>[];
  for (final entity in iosDir.listSync(recursive: true, followLinks: false)) {
    if (entity is File &&
        entity.uri.pathSegments.last == firebaseIosConfigName) {
      problems.add('$firebaseIosConfigName exists at ${entity.path}');
    }
  }
  final project = File('${iosDir.path}/Runner.xcodeproj/project.pbxproj');
  if (!project.existsSync()) {
    problems
        .add('Runner.xcodeproj/project.pbxproj not found under ${iosDir.path}');
    return problems;
  }
  final mentions = project
      .readAsLinesSync()
      .where((line) => line.contains(firebaseIosConfigName))
      .length;
  if (mentions > 0) {
    problems.add(
      'project.pbxproj references $firebaseIosConfigName ($mentions lines): '
      'a Resources build phase would bundle it while push is not admitted',
    );
  }
  return problems;
}
