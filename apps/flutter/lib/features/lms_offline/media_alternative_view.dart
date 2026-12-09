import 'package:material_ui/material_ui.dart';

/// Feature 69 FR-004 / FR-008: media is shown only through a representation
/// the server chose as measured-compatible. When none was chosen (for example
/// HEVC only on a device without a decoder) the approved text or transcript
/// alternative is shown instead; the learner is never given a blank player and
/// essential content never requires watching the video.
class MediaAlternativeView extends StatelessWidget {
  const MediaAlternativeView({
    super.key,
    required this.chosenRepresentationId,
    required this.textAlternative,
    required this.playerBuilder,
  });

  /// `chosen_id` from the server's representation selection, or null.
  final String? chosenRepresentationId;

  /// The approved transcript or text alternative body, or null when none.
  final String? textAlternative;
  final Widget Function(String representationId) playerBuilder;

  @override
  Widget build(BuildContext context) {
    final chosen = chosenRepresentationId;
    final alt = textAlternative;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (chosen != null)
          KeyedSubtree(
            key: const Key('media-player'),
            child: playerBuilder(chosen),
          )
        else
          const Padding(
            padding: EdgeInsets.only(bottom: 8),
            child: Text(
              'Video is not available on this device.',
              key: Key('media-video-unavailable'),
            ),
          ),
        if (alt != null && alt.trim().isNotEmpty)
          Semantics(
            label: 'Text version',
            child: Text(alt, key: const Key('media-text-alternative')),
          )
        else if (chosen == null)
          const Text(
            'A text version is not available yet. Ask your teacher.',
            key: Key('media-no-alternative'),
          ),
      ],
    );
  }
}
