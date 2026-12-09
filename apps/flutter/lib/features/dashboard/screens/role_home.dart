import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/auth/home_role.dart';
import 'home_screen.dart';
import 'instructor_home_screen.dart';
import 'teacher_home_screen.dart';
import 'parent_home_screen.dart';
import 'student_home_screen.dart';
import '../../clinic/screens/nurse_home_screen.dart';
import '../../security/screens/security_home_screen.dart';

/// Renders the dashboard that matches the authenticated user's primary role.
///
/// `/home` routes here instead of straight to [HomeScreen] so a teacher, parent,
/// student, nurse, or security officer each lands on a purpose-built dashboard
/// rather than the generic management stats view. Role → dashboard mapping is
/// decided by [primaryHomeRole] (pure, unit-tested).
///
/// A standalone TVET `instructor` gets [InstructorHomeScreen]: the native app
/// has no TVET workflows yet, so the honest destination is an explicit handoff
/// rather than the student dashboard the resolver used to fall through to.
class RoleHome extends ConsumerWidget {
  const RoleHome({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final roles = ref.watch(authProvider).roles;
    return switch (primaryHomeRole(roles)) {
      HomeRole.management => const HomeScreen(),
      HomeRole.teacher => const TeacherHomeScreen(),
      HomeRole.parent => const ParentHomeScreen(),
      HomeRole.student => const StudentHomeScreen(),
      HomeRole.nurse => const NurseHomeScreen(),
      HomeRole.security => const SecurityHomeScreen(),
      HomeRole.instructor => const InstructorHomeScreen(),
    };
  }
}
