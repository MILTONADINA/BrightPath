import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../../../core/update/update_launch.dart';
import 'dashboard_scaffold.dart';

/// Base URL of the web portal that serves the TVET instructor workspace.
/// Overridable at build time (`--dart-define=PORTAL_BASE_URL=…`) exactly like
/// `API_BASE_URL`, so staging/self-hosted tenants are not hardcoded to prod.
const String portalBaseUrl = String.fromEnvironment(
  'PORTAL_BASE_URL',
  defaultValue: 'https://bright-path-ten.vercel.app',
);

/// The portal route that actually implements the instructor workspace
/// (`apps/portal/src/routes/support.routes.tsx` →
/// `rbacRoute('/tvet/instructor/dashboard', TVETInstructorDashboard)`).
const String instructorPortalPath = '/tvet/instructor/dashboard';

/// Full address an instructor should open to run their workflows today.
String get instructorPortalUrl => '$portalBaseUrl$instructorPortalPath';

/// Injectable URL opener so the handoff control is provable in a widget test.
typedef ExternalUrlLauncher = Future<void> Function(String url);

/// Home for a standalone TVET `instructor`.
///
/// The backend authorizes `instructor` for assigned units, pending
/// competency assessments and attachment logbooks, but those screens do not
/// exist in the native app yet, and the online attendance/grades/timetable
/// controllers grant only `@Roles(ADMIN, TEACHER)`. Rendering the student (or
/// teacher) dashboard here would put controls in front of the user that 403 or
/// bounce straight back to `/home`. This screen instead states plainly what is
/// not here yet, hands off to the surface that does implement it, and offers
/// only the native workflow an instructor is genuinely authorized for
/// (messaging — `@SkipRoles()` on the conversations controller).
class InstructorHomeScreen extends StatelessWidget {
  /// Defaults to the shared external-URL helper; overridden in tests.
  final ExternalUrlLauncher launcher;

  const InstructorHomeScreen({
    super.key,
    this.launcher = launchExternalUrl,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return DashboardScaffold(
      title: 'BrightPath',
      children: [
        Text(
          'Instructor workspace',
          style: theme.textTheme.headlineSmall
              ?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 4),
        Text(
          'Not in the mobile app yet',
          style: theme.textTheme.bodyMedium
              ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
        ),
        const SizedBox(height: 24),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.school_outlined,
                      color: theme.colorScheme.primary,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Assigned units, competency assessments and logbooks',
                        style: theme.textTheme.titleMedium
                            ?.copyWith(fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  'These run in the BrightPath web portal. Open it on this '
                  'phone or on a computer and sign in with the same account.',
                  style: theme.textTheme.bodyMedium,
                ),
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: () => launcher(instructorPortalUrl),
                  icon: const Icon(Icons.open_in_new),
                  label: const Text('Open the web portal'),
                ),
                const SizedBox(height: 12),
                SelectableText(
                  instructorPortalUrl,
                  style: theme.textTheme.bodySmall
                      ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 24),
        Text(
          'Available here',
          style: theme.textTheme.titleMedium
              ?.copyWith(fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 12),
        Card(
          child: ListTile(
            leading: const Icon(Icons.message_outlined),
            title: const Text('Messages'),
            subtitle: const Text('Message colleagues, trainees and guardians'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.go('/messages'),
          ),
        ),
      ],
    );
  }
}
