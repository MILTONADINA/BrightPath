import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_service.dart';
import '../auth/home_role.dart';
import '../../features/dashboard/screens/role_home.dart';
import 'capability_admission.dart';
import 'capability_destination_rules.dart';
import 'capability_projection.dart';
import 'capability_providers.dart';

/// `/home` gate (feature 41 FR-010). The role-selected nurse and security
/// dashboards ARE the health and security prototypes, so a role label alone
/// must not render them: unless the projection admits the prototype family,
/// the user gets a neutral landing instead. Other dashboards are unchanged
/// here; their gated tiles are blocked by the route gate.
const _prototypeHomes = <HomeRole, String>{
  HomeRole.nurse: '/clinic',
  HomeRole.security: '/security',
};

/// True when [home] is a prototype dashboard the projection does not admit.
bool homeNeedsNeutralLanding(
  HomeRole home,
  CapabilityProjection projection,
  CapabilityContext context, {
  List<CapabilityRouteRule> rules = nativeCapabilityRules,
}) {
  final family = _prototypeHomes[home];
  if (family == null) return false;
  return !isRouteAdmitted(family, projection, context, rules: rules);
}

class CapabilityGatedHome extends ConsumerWidget {
  const CapabilityGatedHome({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final home = primaryHomeRole(ref.watch(authProvider).roles);
    final snapshot = watchCapabilitySnapshot(ref);
    if (!homeNeedsNeutralLanding(
      home,
      snapshot.projection,
      snapshot.context,
      rules: ref.watch(nativeCapabilityRulesProvider),
    )) {
      return const RoleHome();
    }
    return const CapabilityNeutralHome();
  }
}

/// Neutral landing: text only, no data, no success path.
class CapabilityNeutralHome extends StatelessWidget {
  const CapabilityNeutralHome({super.key});

  static const message =
      'Nothing for your work is turned on in the app yet. Your school '
      'decides what is available.';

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
