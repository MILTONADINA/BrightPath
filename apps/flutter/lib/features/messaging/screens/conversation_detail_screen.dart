import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/message_models.dart';
import '../providers/messages_providers.dart';
import '../../../core/auth/auth_service.dart';
import '../../../shared/widgets/image_picker_widget.dart';

/// Conversation detail screen — shows messages in a conversation with real-time
/// updates via Supabase Realtime and optimistic message sending.
///
/// When [embedded] is true (desktop master-detail), no Scaffold / AppBar is
/// rendered — the parent shell provides the chrome.
class ConversationDetailScreen extends ConsumerStatefulWidget {
  final String conversationId;

  /// Set to true when used as the detail panel in a desktop master-detail layout.
  final bool embedded;

  const ConversationDetailScreen({
    super.key,
    required this.conversationId,
    this.embedded = false,
  });

  @override
  ConsumerState<ConversationDetailScreen> createState() =>
      _ConversationDetailScreenState();
}

class _ConversationDetailScreenState
    extends ConsumerState<ConversationDetailScreen> {
  final _messageController = TextEditingController();
  final _scrollController = ScrollController();
  bool _isSending = false;

  /// Set when an image has been picked + uploaded via [ImagePickerWidget].
  /// Cleared after the image message is sent.
  // ignore: unused_field
  String? _pendingAttachmentUrl;

  /// Whether the attachment picker sheet is currently showing.
  bool _showAttachmentPicker = false;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);

    // Mark as read when entering the conversation
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref
          .read(conversationMessagesProvider(widget.conversationId))
          .markAsRead();
    });
  }

  @override
  void dispose() {
    _messageController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    // Load more when scrolling near the top (older messages)
    if (_scrollController.position.pixels <=
        _scrollController.position.minScrollExtent + 100) {
      ref
          .read(conversationMessagesProvider(widget.conversationId))
          .loadMore();
    }
  }

  Future<void> _sendMessage() async {
    final text = _messageController.text.trim();
    if (text.isEmpty || _isSending) return;

    setState(() => _isSending = true);
    _messageController.clear();

    try {
      await ref
          .read(conversationMessagesProvider(widget.conversationId))
          .sendMessage(text);

      // Scroll to bottom after sending
      _scrollToBottom();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to send message: $e'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isSending = false);
    }
  }

  /// Called by [ImagePickerWidget] when an upload completes successfully.
  void _onImageUploaded(String fileUrl) {
    setState(() {
      _pendingAttachmentUrl = fileUrl;
      _showAttachmentPicker = false;
    });
    // Immediately send the image as a message
    _sendImageMessage(fileUrl);
  }

  Future<void> _sendImageMessage(String attachmentUrl) async {
    if (_isSending) return;
    setState(() => _isSending = true);

    try {
      await ref
          .read(conversationMessagesProvider(widget.conversationId))
          .sendMessage(
            '', // content is empty for image-only messages
            contentType: 'image',
            attachmentUrl: attachmentUrl,
          );
      _scrollToBottom();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to send image: $e'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSending = false;
          _pendingAttachmentUrl = null;
        });
      }
    }
  }

  void _toggleAttachmentPicker() {
    setState(() => _showAttachmentPicker = !_showAttachmentPicker);
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final asyncMessagesState =
        ref.watch(conversationMessagesStateProvider(widget.conversationId));
    final authState = ref.watch(authProvider);
    final currentUserId = authState.user?.id ?? '';
    final messagesState = asyncMessagesState.value ??
        const ConversationMessagesState();
    final messages = messagesState.messages;

    final body = Column(
      children: [
        // Embedded header — shown only in desktop detail panel
        if (widget.embedded)
          Container(
            height: 56,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            alignment: Alignment.centerLeft,
            decoration: BoxDecoration(
              border: Border(
                bottom: BorderSide(
                    color: theme.colorScheme.outlineVariant, width: 0.5),
              ),
            ),
            child: Text(
              'Conversation', // TODO: resolve participant name
              style: theme.textTheme.titleMedium
                  ?.copyWith(fontWeight: FontWeight.w600),
            ),
          ),

          // Messages list
          Expanded(
            child: messagesState.isLoading
                ? const Center(child: CircularProgressIndicator())
                : messagesState.error != null && messages.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text('Error: ${messagesState.error}'),
                            const SizedBox(height: 8),
                            FilledButton(
                              onPressed: () {
                                ref.invalidate(conversationMessagesStateProvider(
                                    widget.conversationId));
                              },
                              child: const Text('Retry'),
                            ),
                          ],
                        ),
                      )
                    : messages.isEmpty
                        ? Center(
                            child: Text(
                              'No messages yet.\nSend the first message!',
                              textAlign: TextAlign.center,
                              style: theme.textTheme.bodyMedium?.copyWith(
                                color: theme.colorScheme.onSurfaceVariant,
                              ),
                            ),
                          )
                        : ListView.builder(
                            controller: _scrollController,
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 8),
                            itemCount: messages.length,
                            itemBuilder: (context, index) {
                              final message = messages[index];
                              final isMe = message.sender.id == currentUserId;
                              final isPending =
                                  message.id.startsWith('pending_');

                              final showDateSeparator = index == 0 ||
                                  !_isSameDay(
                                    messages[index - 1].createdAt,
                                    message.createdAt,
                                  );

                              return Column(
                                children: [
                                  if (showDateSeparator)
                                    _DateSeparator(date: message.createdAt),
                                  _MessageBubble(
                                    message: message,
                                    isMe: isMe,
                                    isPending: isPending,
                                  ),
                                ],
                              );
                            },
                          ),
          ),

          // Attachment picker panel — shown when the attachment button is tapped
          if (_showAttachmentPicker)
            _AttachmentPanel(
              conversationId: widget.conversationId,
              onImageUploaded: _onImageUploaded,
              onDismiss: _toggleAttachmentPicker,
            ),

          // Message input
          _MessageInput(
            controller: _messageController,
            isSending: _isSending,
            onSend: _sendMessage,
            onAttachmentTap: _toggleAttachmentPicker,
            attachmentActive: _showAttachmentPicker,
          ),
        ],
      );

    // Embedded mode: no Scaffold — the parent shell provides chrome.
    if (widget.embedded) return body;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Conversation'),
        // TODO: Show conversation title/participant name
      ),
      body: body,
    );
  }

  bool _isSameDay(DateTime a, DateTime b) {
    return a.year == b.year && a.month == b.month && a.day == b.day;
  }
}

// ── Message Bubble Widget ──────────────────────────────────────────────

class _MessageBubble extends StatelessWidget {
  final Message message;
  final bool isMe;
  final bool isPending;

  const _MessageBubble({
    required this.message,
    required this.isMe,
    required this.isPending,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Align(
      alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.75,
        ),
        margin: const EdgeInsets.symmetric(vertical: 2),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: isMe
              ? theme.colorScheme.primary
              : theme.colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(16),
            topRight: const Radius.circular(16),
            bottomLeft: Radius.circular(isMe ? 16 : 4),
            bottomRight: Radius.circular(isMe ? 4 : 16),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            // Image attachment — rendered as a tappable network image
            if (message.contentType == 'image' &&
                message.attachmentUrl != null)
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Image.network(
                  message.attachmentUrl!,
                  width: 200,
                  height: 200,
                  fit: BoxFit.cover,
                  loadingBuilder: (_, child, progress) {
                    if (progress == null) return child;
                    return SizedBox(
                      width: 200,
                      height: 200,
                      child: Center(
                        child: CircularProgressIndicator(
                          value: progress.expectedTotalBytes != null
                              ? progress.cumulativeBytesLoaded /
                                  progress.expectedTotalBytes!
                              : null,
                        ),
                      ),
                    );
                  },
                  errorBuilder: (context, error, _) => const SizedBox(
                    width: 200,
                    height: 48,
                    child: Center(child: Icon(Icons.broken_image_outlined)),
                  ),
                ),
              )
            else if (message.content.isNotEmpty)
              Text(
                message.content,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: isMe
                      ? theme.colorScheme.onPrimary
                      : theme.colorScheme.onSurface,
                ),
              ),
            const SizedBox(height: 2),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  _formatTime(message.createdAt),
                  style: theme.textTheme.bodySmall?.copyWith(
                    fontSize: 10,
                    color: isMe
                        ? theme.colorScheme.onPrimary.withValues(alpha: 0.7)
                        : theme.colorScheme.onSurfaceVariant,
                  ),
                ),
                if (isPending) ...[
                  const SizedBox(width: 4),
                  SizedBox(
                    width: 10,
                    height: 10,
                    child: CircularProgressIndicator(
                      strokeWidth: 1.5,
                      color: isMe
                          ? theme.colorScheme.onPrimary
                          : theme.colorScheme.primary,
                    ),
                  ),
                ],
                if (message.isEdited) ...[
                  const SizedBox(width: 4),
                  Text(
                    'edited',
                    style: theme.textTheme.bodySmall?.copyWith(
                      fontSize: 10,
                      fontStyle: FontStyle.italic,
                      color: isMe
                          ? theme.colorScheme.onPrimary.withValues(alpha: 0.7)
                          : theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }

  String _formatTime(DateTime dt) {
    final hour = dt.hour.toString().padLeft(2, '0');
    final minute = dt.minute.toString().padLeft(2, '0');
    return '$hour:$minute';
  }
}

// ── Date Separator ─────────────────────────────────────────────────────

class _DateSeparator extends StatelessWidget {
  final DateTime date;

  const _DateSeparator({required this.date});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final now = DateTime.now();
    String label;

    if (_isSameDay(date, now)) {
      label = 'Today';
    } else if (_isSameDay(date, now.subtract(const Duration(days: 1)))) {
      label = 'Yesterday';
    } else {
      label = '${date.day}/${date.month}/${date.year}';
    }

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Center(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Text(
            label,
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
              fontSize: 11,
            ),
          ),
        ),
      ),
    );
  }

  bool _isSameDay(DateTime a, DateTime b) {
    return a.year == b.year && a.month == b.month && a.day == b.day;
  }
}

// ── Attachment Panel ────────────────────────────────────────────────────

/// Slides in above the input bar. Houses the [ImagePickerWidget] so the user
/// can pick and upload a photo before (or instead of) typing.
class _AttachmentPanel extends StatelessWidget {
  final String conversationId;
  final void Function(String fileUrl) onImageUploaded;
  final VoidCallback onDismiss;

  const _AttachmentPanel({
    required this.conversationId,
    required this.onImageUploaded,
    required this.onDismiss,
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
            'Send a photo',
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
                thumbnailSize: 80,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'Tap the box to choose from your camera or photo library.',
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

// ── Message Input ──────────────────────────────────────────────────────

class _MessageInput extends StatelessWidget {
  final TextEditingController controller;
  final bool isSending;
  final VoidCallback onSend;
  final VoidCallback onAttachmentTap;
  final bool attachmentActive;

  const _MessageInput({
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
      padding: EdgeInsets.only(
        left: 12,
        right: 8,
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
            // Attachment button — toggles the image picker panel
            IconButton(
              icon: Icon(
                attachmentActive
                    ? Icons.close
                    : Icons.attach_file,
              ),
              onPressed: onAttachmentTap,
              iconSize: 22,
              visualDensity: VisualDensity.compact,
              color: attachmentActive
                  ? theme.colorScheme.primary
                  : null,
              tooltip: attachmentActive ? 'Close' : 'Attach image',
            ),

            // Text input
            Expanded(
              child: TextField(
                controller: controller,
                maxLines: 4,
                minLines: 1,
                textCapitalization: TextCapitalization.sentences,
                textInputAction: TextInputAction.newline,
                decoration: InputDecoration(
                  hintText: 'Type a message...',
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
