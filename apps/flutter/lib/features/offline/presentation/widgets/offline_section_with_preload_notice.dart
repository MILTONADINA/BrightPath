import 'package:material_ui/material_ui.dart';

import '../../../../l10n/sync/sync_l10n.dart';
import '../../../offline_attention/unmatched_work_section.dart';
import '../screens/offline_section_screen.dart';

/// The Offline section, saying that preloading data is not available. The
/// section is reachable without a capability (feature 41 FR-009) while
/// `/offline/preload` stays refused, so nothing here links to it.
class OfflineSectionWithPreloadNotice extends StatelessWidget {
  const OfflineSectionWithPreloadNotice({super.key});

  @override
  Widget build(BuildContext context) => Column(
        children: [
          const Expanded(child: OfflineSectionScreen()),
          const UnmatchedWorkNotice(),
          Material(
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Text(context.syncL10n.syncPreloadUnavailable),
              ),
            ),
          ),
        ],
      );
}
