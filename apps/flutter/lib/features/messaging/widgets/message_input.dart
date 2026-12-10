import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../../../core/validation/sync_text_constraints.dart';
import '../../../l10n/l10n_context.dart';
import '../../../shared/widgets/image_picker_widget.dart';

/// Text input bar with send button and attachment toggle for conversations.
class MessageInput extends StatelessWidget {
  final TextEditingController controller;
  final bool isSending;
  final VoidCallback onSend;
  final VoidCallback onAttachmentTap;
  final bool attachmentActive;

  const MessageInput({
    super.key,
    required this.controller,
    required this.isSending,
    required this.onSend,
    required this.onAttachmentTap,
    this.attachmentActive = false,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      // Feature 40 FR-002: directional so the bar mirrors in right-to-left.
      padding: EdgeInsetsDirectional.only(
        start: 12,
        end: 8,
        top: 8,
        bottom: MediaQuery.of(context).viewInsets.bottom > 0 ? 8 : 24,
      ),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        border: Border(
          top: BorderSide(
            color: theme.colorScheme.outlineVariant.withValues(alpha: 0.5),
          ),
        ),
      ),
      child: SafeArea(
        top: false,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            // Attachment button
            IconButton(
              icon: Icon(attachmentActive ? Icons.close : Icons.attach_file),
              onPressed: onAttachmentTap,
              iconSize: 22,
              // No compact density: the control keeps its 48 dp target.
              color: attachmentActive ? theme.colorScheme.primary : null,
              tooltip: attachmentActive
                  ? context.l10n.closeAttachment
                  : context.l10n.attachImage,
            ),

            // Text input
            Expanded(
              child: TextField(
                controller: controller,
                maxLength: messageContentMaxLength,
                maxLengthEnforcement: MaxLengthEnforcement.enforced,
                maxLines: 4,
                minLines: 1,
                textCapitalization: TextCapitalization.sentences,
                textInputAction: TextInputAction.newline,
                decoration: InputDecoration(
                  hintText: context.l10n.typeMessage,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(24),
                    borderSide: BorderSide.none,
                  ),
                  filled: true,
                  fillColor: theme.colorScheme.surfaceContainerHighest,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 10,
                  ),
                  isDense: true,
                ),
              ),
            ),

            const SizedBox(width: 4),

            // Send button
            IconButton.filled(
              onPressed: isSending ? null : onSend,
              icon: isSending
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.send),
              iconSize: 20,
            ),
          ],
        ),
      ),
    );
  }
}

/// Panel that slides in above the input bar to pick and upload a photo.
class AttachmentPanel extends StatelessWidget {
  final String conversationId;
  final void Function(String fileUrl) onImageUploaded;
  final VoidCallback onDismiss;

  /// R74: builds the offline-reconcile context (conversationId +
  /// clientMessageId) for a QUEUED image upload, so the replayed upload can send
  /// the message with the server attachment URL instead of orphaning it.
  final Map<String, dynamic> Function()? buildReconcileContext;

  const AttachmentPanel({
    super.key,
    required this.conversationId,
    required this.onImageUploaded,
    required this.onDismiss,
    this.buildReconcileContext,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerLow,
        border: Border(
          top: BorderSide(
            color: theme.colorScheme.outlineVariant.withValues(alpha: 0.5),
          ),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            context.l10n.sendPhoto,
            style: theme.textTheme.labelMedium?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              ImagePickerWidget(
                onUploaded: onImageUploaded,
                uploadContext: 'message',
                buildReconcileContext: buildReconcileContext,
                thumbnailSize: 80,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  context.l10n.choosePhoto,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
