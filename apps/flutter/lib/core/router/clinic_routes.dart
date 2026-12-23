import 'package:go_router/go_router.dart';

import '../../features/clinic/screens/clinic_visit_form_screen.dart';
import '../../features/clinic/screens/clinic_visits_screen.dart';

/// Nurse clinic (offline-capable logging via the sync queue).
final clinicRoutes = <RouteBase>[
  GoRoute(
    path: '/clinic/visits',
    builder: (context, _) => const ClinicVisitsScreen(),
  ),
  GoRoute(
    path: '/clinic/visit/new',
    builder: (context, _) => const ClinicVisitFormScreen(),
  ),
];
