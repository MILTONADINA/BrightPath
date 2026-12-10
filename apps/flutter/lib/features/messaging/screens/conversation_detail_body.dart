import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../l10n/l10n_context.dart';
import '../providers/message_custody_provider.dart';
import '../providers/messages_providers.dart';
import '../widgets/message_list.dart';
import '../widgets/message_input.dart';

/// The composed body area of the conversation detail screen.
///
/// Separated from the main screen widget to keep conversation_detail_screen.dart
/// small — it contains the header-when-embedded bar, the [MessageList],
/// attachment panel, and input bar stacked in a column.
class ConversationDetailBody extends StatelessWidget {
  final String conversationId;
  final ConversationMessagesState messagesState;
  final String currentUserId;
  final bool embedded;
  final bool showAttachmentPicker;
  final bool isSending;
  final TextEditingController messageController;
  final ScrollController scrollController;
  final VoidCallback onSend;
  final VoidCallback onToggleAttachmentPicker;
  final ValueChanged<String> onImageUploaded;
  final VoidCallback onRetry;

  /// R74: builds the offline-reconcile context for a queued image upload.
  final Map<String, dynamic> Function()? buildReconcileContext;

  const ConversationDetailBody({
    super.key,
    required this.conversationId,
    required this.messagesState,
    required this.currentUserId,
    required this.embedded,
    required this.showAttachmentPicker,
    required this.isSending,
    required this.messageController,
    required this.scrollController,
    required this.onSend,
    required this.onToggleAttachmentPicker,
    required this.onImageUploaded,
    required this.onRetry,
    this.buildReconcileContext,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Column(
      children: [
        if (embedded)
          Container(
            // Feature 40 FR-002: grows with text scale (min 56 dp) and
            // aligns to the start edge so it mirrors in right-to-left.
            constraints: const BoxConstraints(minHeight: 56),
            padding: const EdgeInsetsDirectional.symmetric(horizontal: 16),
            alignment: AlignmentDirectional.centerStart,
            decoration: BoxDecoration(
              border: Border(
                bottom: BorderSide(
                  color: theme.colorScheme.outlineVariant,
                  width: 0.5,
                ),
              ),
            ),
            child: Text(
              context.l10n.conversation,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        MessageCustodyNotice(conversationId: conversationId),
        Expanded(
          child: MessageList(
            messages: messagesState.messages,
            currentUserId: currentUserId,
            isLoading: messagesState.isLoading,
            error: messagesState.error?.toString(),
            scrollController: scrollController,
            onRetry: onRetry,
          ),
        ),
        if (showAttachmentPicker)
          AttachmentPanel(
            conversationId: conversationId,
            onImageUploaded: onImageUploaded,
            onDismiss: onToggleAttachmentPicker,
            buildReconcileContext: buildReconcileContext,
          ),
        MessageInput(
          controller: messageController,
          isSending: isSending,
          onSend: onSend,
          onAttachmentTap: onToggleAttachmentPicker,
          attachmentActive: showAttachmentPicker,
        ),
      ],
    );
  }
}

/// FR-009 (BP-OFFLINE-INTENT-001): custody of queued sends on this device.
///
/// Own sends saved locally read "saved on this device and not yet sent" —
/// never delivered, read or committed. After a custody change or restart,
/// another principal's queued sends are reported as locked with an explicit
/// recovery path; they are not shown, sent or purged from here.
class MessageCustodyNotice extends ConsumerWidget {
  const MessageCustodyNotice({super.key, required this.conversationId});

  final String conversationId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final retained = ref.watch(conversationRetainedIntentsProvider(conversationId));
    final locked = ref.watch(messageCustodyRecoveryProvider).lockedForeignIntents;
    if (retained == 0 && locked == 0) return const SizedBox.shrink();
    final l10n = context.l10n;
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      container: true,
      liveRegion: true,
      child: Material(
        color: scheme.surfaceContainerHigh,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 8, 8),
          child: Row(
            children: [
              const ExcludeSemantics(child: Icon(Icons.phone_android, size: 18)),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (retained > 0)
                      Text(
                        l10n.messageCustodyRetained(retained),
                        key: const ValueKey('message-custody-retained'),
                      ),
                    if (locked > 0)
                      Text(
                        l10n.messageCustodyLocked(locked),
                        key: const ValueKey('message-custody-locked'),
                      ),
                  ],
                ),
              ),
              if (locked > 0)
                TextButton(
                  onPressed: () => context.push('/sync/repair'),
                  child: Text(l10n.messageCustodyOpenRepair),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
