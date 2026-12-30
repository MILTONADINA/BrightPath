import 'package:material_ui/material_ui.dart';

/// Feature 33 (FR-008, FR-009) copy. Mirrors SECURITY_OPS_COPY in
/// backend/src/common/graph-security-operations-policy-helper.ts.
class SecurityManualProcedureCopy {
  static const title = 'Follow the manual procedure';
  static const manualProcedure =
      "The app cannot confirm this. Follow your school's manual procedure.";
  static const notAnEmergencyControl =
      'BrightPath records what staff did. It does not open doors, control '
      "access, run an evacuation or replace your school's physical entry, "
      'evacuation and emergency procedures.';
}

final RegExp _completionClaim = RegExp(
  r'\ball[\s-]+clear\b|\b(?:evacuation|headcount|head count|roll call|lockdown|access control|patrol|round)s?\s+(?:is\s+|are\s+|was\s+)?(?:complete|completed|done|finished|secured?)\b|\beveryone\s+(?:is\s+)?(?:accounted|safe|out)\b|\bsite\s+(?:is\s+)?safe\b|\b(?:visitor\s+)?cleared\b',
  caseSensitive: false,
);

/// Copy gate: true when [text] claims physical completion or safety.
bool containsSecurityCompletionClaim(String text) =>
    _completionClaim.hasMatch(text);

/// Shown whenever the app cannot confirm physical state. It never reports
/// evacuation, headcount, access control or a round as complete.
class SecurityManualProcedurePanel extends StatelessWidget {
  const SecurityManualProcedurePanel({
    super.key,
    required this.connectivity,
    required this.backendReachable,
    this.approvedProcedure,
  });

  final bool connectivity;
  final bool backendReachable;
  final String? approvedProcedure;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final outage = !connectivity || !backendReachable;
    final procedure = approvedProcedure != null &&
            !containsSecurityCompletionClaim(approvedProcedure!)
        ? approvedProcedure
        : null;
    return Semantics(
      container: true,
      label: 'Security operations notice',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (outage)
            Card(
              color: theme.colorScheme.secondaryContainer,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(children: [
                      const Icon(Icons.info_outline),
                      const SizedBox(width: 8),
                      Text(SecurityManualProcedureCopy.title,
                          style: theme.textTheme.titleMedium,),
                    ],),
                    const SizedBox(height: 8),
                    const Text(SecurityManualProcedureCopy.manualProcedure),
                    if (procedure != null) ...[
                      const SizedBox(height: 8),
                      Text(procedure),
                    ],
                  ],
                ),
              ),
            ),
          const SizedBox(height: 8),
          Text(SecurityManualProcedureCopy.notAnEmergencyControl,
              style: theme.textTheme.bodySmall,),
        ],
      ),
    );
  }
}
