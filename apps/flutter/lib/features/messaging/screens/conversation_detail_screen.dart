import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/message_models.dart';
import '../providers/messages_providers.dart';
import '../../../core/auth/auth_service.dart';
import '../widgets/message_list.dart';
import '../widgets/message_input.dart';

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

  void _onImageUploaded(String fileUrl) {
    setState(() {
      _pendingAttachmentUrl = fileUrl;
      _showAttachmentPicker = false;
    });
    _sendImageMessage(fileUrl);
  }

  Future<void> _sendImageMessage(String attachmentUrl) async {
    if (_isSending) return;
    setState(() => _isSending = true);

    try {
      await ref
          .read(conversationMessagesProvider(widget.conversationId))
          .sendMessage(
            '',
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
    final messagesState =
        asyncMessagesState.value ?? const ConversationMessagesState();

    final body = Column(
      children: [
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
              'Conversation',
              style: theme.textTheme.titleMedium
                  ?.copyWith(fontWeight: FontWeight.w600),
            ),
          ),

        Expanded(
          child: MessageList(
            messages: messagesState.messages,
            currentUserId: currentUserId,
            isLoading: messagesState.isLoading,
            error: messagesState.error?.toString(),
            scrollController: _scrollController,
            onRetry: () => ref.invalidate(
                conversationMessagesStateProvider(widget.conversationId)),
          ),
        ),

        if (_showAttachmentPicker)
          AttachmentPanel(
            conversationId: widget.conversationId,
            onImageUploaded: _onImageUploaded,
            onDismiss: _toggleAttachmentPicker,
          ),

        MessageInput(
          controller: _messageController,
          isSending: _isSending,
          onSend: _sendMessage,
          onAttachmentTap: _toggleAttachmentPicker,
          attachmentActive: _showAttachmentPicker,
        ),
      ],
    );

    if (widget.embedded) return body;

    return Scaffold(
      appBar: AppBar(title: const Text('Conversation')),
      body: body,
    );
  }
}
