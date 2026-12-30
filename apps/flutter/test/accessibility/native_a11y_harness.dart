// Feature 40 native accessibility run (FR-002). Shared harness for the
// widget tests under test/accessibility/. These results are the NATIVE
// (Flutter) accessibility report and are run and reported separately from
// the web (portal Playwright/axe) run:
//   cd apps/flutter && flutter test test/accessibility
import 'package:brightpath/core/ux/bidi_identifier.dart';
import 'package:brightpath/core/ux/motion_and_targets.dart';
import 'package:brightpath/core/ux/person_name_display.dart';
import 'package:brightpath/core/ux/semantic_status_badge.dart';
import 'package:brightpath/core/ux/semantic_status_tokens.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

/// Group prefix so the native report is filterable apart from web results.
const String kNativeA11yReport =
    'NATIVE-A11Y (Flutter, reported separately from web)';

/// Pins a phone-sized logical surface (360 x 640 dp) for the test.
void usePhoneSurface(
  WidgetTester tester, {
  Size logical = const Size(360, 640),
}) {
  tester.view.devicePixelRatio = 3.0;
  tester.view.physicalSize = logical * 3.0;
  addTearDown(tester.view.reset);
}

/// Wraps [child] with a theme carrying the status tokens plus the requested
/// direction, text scale and reduced-motion preference.
Widget a11yHarness({
  required Widget child,
  TextDirection direction = TextDirection.ltr,
  double textScale = 1.0,
  bool disableAnimations = false,
  BrightPathStatusTokens tokens = BrightPathStatusTokens.light,
}) {
  return MaterialApp(
    theme: ThemeData(useMaterial3: true, extensions: [tokens]),
    home: Builder(
      builder: (context) => MediaQuery(
        data: MediaQuery.of(context).copyWith(
          textScaler: TextScaler.linear(textScale),
          disableAnimations: disableAnimations,
        ),
        child: Directionality(textDirection: direction, child: child),
      ),
    ),
  );
}

/// A representative native screen built only from the Feature 40 UX
/// primitives plus stock Material 3 controls.
class NativeA11yProbeScreen extends StatefulWidget {
  const NativeA11yProbeScreen({super.key, this.onPrimary});

  final VoidCallback? onPrimary;

  @override
  State<NativeA11yProbeScreen> createState() => NativeA11yProbeScreenState();
}

class NativeA11yProbeScreenState extends State<NativeA11yProbeScreen> {
  bool detailsVisible = false;
  int customTaps = 0;

  void toggleDetails() => setState(() => detailsVisible = !detailsVisible);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Attendance'),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh),
            onPressed: () {},
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const PersonNameText('Wanjiru', key: Key('single-part-name')),
          const SizedBox(height: 8),
          const BidiIsolatedIdentifier(
            'ADM-2026-0042',
            key: Key('admission-id'),
            fieldLabel: 'Admission number',
          ),
          const SizedBox(height: 8),
          const Align(
            alignment: AlignmentDirectional.centerStart,
            child: SemanticStatusBadge(
              key: Key('status-badge'),
              status: SemanticStatus.success,
              label: 'Present',
            ),
          ),
          const SizedBox(height: 16),
          AnimatedOpacity(
            key: const Key('details'),
            opacity: detailsVisible ? 1 : 0,
            duration: motionDuration(
              context,
              const Duration(milliseconds: 300),
            ),
            child: const Text('Marked at 08:01'),
          ),
          const SizedBox(height: 16),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: AccessibleTapControl(
              key: const Key('custom-control'),
              label: 'Show details',
              onPressed: () {
                customTaps++;
                toggleDetails();
              },
              child: const Icon(Icons.expand_more, size: 20),
            ),
          ),
          const SizedBox(height: 16),
          FilledButton(
            key: const Key('primary-action'),
            onPressed: widget.onPrimary ?? () {},
            child: const Text('Save register'),
          ),
        ],
      ),
    );
  }
}
