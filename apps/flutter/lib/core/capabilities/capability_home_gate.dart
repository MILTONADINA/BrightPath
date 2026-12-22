import 'package:material_ui/material_ui.dart';
import '../auth/home_role.dart';
import 'capability_destination_rules.dart';
import 'capability_projection.dart';

/// Compatibility decision for dashboard callers. No role-selected dashboard
/// has an entry-handler operation binding; admitting a destination or prototype
/// does not admit a dashboard's independent business reads.
bool homeNeedsNeutralLanding(
  HomeRole home,
  CapabilityProjection projection,
  CapabilityContext context, {
  List<CapabilityRouteRule> rules = nativeCapabilityRules,
}) {
  return true;
}

/// The ungated landing is data-free for every identity. Business journeys are
/// reached through the operation-filtered shell, never through a role dashboard.
class CapabilityGatedHome extends StatelessWidget {
  const CapabilityGatedHome({super.key});

  @override
  Widget build(BuildContext context) => const CapabilityNeutralHome();
}

/// Neutral landing: text only, no data, no success path.
class CapabilityNeutralHome extends StatelessWidget {
  const CapabilityNeutralHome({super.key});

  static const message =
      'Choose an available journey from the navigation. Only work admitted '
      'by your school is shown; if none is listed, it is not available yet.';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Home')),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Semantics(
          container: true,
          child: Text(message, style: Theme.of(context).textTheme.bodyLarge),
        ),
      ),
    );
  }
}
