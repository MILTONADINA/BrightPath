import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../data/attendance_session_options.dart';
import 'attendance_session_chooser.dart';

/// The same chooser guards inline and full-screen entry points. A principal,
/// school or sign-in replacement disposes old in-flight reads and editors.
class AttendanceSessionGate extends ConsumerWidget {
  const AttendanceSessionGate({
    required this.classId,
    required this.builder,
    super.key,
  });
  final String classId;
  final AttendanceSessionBuilder builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    return AttendanceSessionChooser(
      key: ValueKey(
        (
          classId,
          auth.user?.id,
          auth.tenantId,
          auth.organizationId,
          auth.user?.lastSignInAt,
          auth.status
        ),
      ),
      online: ref.watch(isOnlineProvider),
      load: () async => attendanceSessionOptions(
        (await ref
                .read(apiClientProvider)
                .get<Object?>('/attendance/policies/current'))
            .data,
      ),
      builder: builder,
    );
  }
}
