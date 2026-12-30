import 'package:material_ui/material_ui.dart';

/// First-school refusal state: no named native approval operation is admitted.
///
/// This screen intentionally has no data provider or decision controls. Adding
/// an enabled journey requires its generated operation and durable intent
/// contract; the legacy generic approval-draft helper does not grant admission.
/// Keep the existing route admission boundary when mounting this screen.
class ApprovalsScreen extends StatelessWidget {
  const ApprovalsScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Approvals')),
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Semantics(
              key: const Key('approvals-unavailable'),
              container: true,
              liveRegion: true,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'No approval operations enabled',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'This release profile does not enable approvals on this phone. '
                    'You cannot submit decisions or save approval drafts here.',
                  ),
                ],
              ),
            ),
          ),
        ),
      );
}
