import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/messages_providers.dart';
import '../../../core/auth/auth_service.dart';
import 'conversation_detail_body.dart';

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

  /// R74: self-describing context persisted with an OFFLINE-queued image upload
  /// so the replayed upload can POST /messages with the resolved attachment URL
  /// (idempotent by clientMessageId) instead of orphaning it at the local path.
  /// A fresh stable clientMessageId is minted per pick, matching the controller's
  /// `${userId}_${ms}` format so an online and a replayed send never collide.
  Map<String, dynamic> _buildReconcileContext(String currentUserId) => {
        'conversationId': widget.conversationId,
        'clientMessageId':
            '${currentUserId}_${DateTime.now().millisecondsSinceEpoch}',
        'content': '',
      };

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
    final asyncMessagesState =
        ref.watch(conversationMessagesStateProvider(widget.conversationId));
    final authState = ref.watch(authProvider);
    final currentUserId = authState.user?.id ?? '';
    final messagesState =
        asyncMessagesState.value ?? const ConversationMessagesState();

    final body = ConversationDetailBody(
      conversationId: widget.conversationId,
      messagesState: messagesState,
      currentUserId: currentUserId,
      embedded: widget.embedded,
      showAttachmentPicker: _showAttachmentPicker,
      isSending: _isSending,
      messageController: _messageController,
      scrollController: _scrollController,
      onSend: _sendMessage,
      onToggleAttachmentPicker: _toggleAttachmentPicker,
      onImageUploaded: _onImageUploaded,
      buildReconcileContext: () => _buildReconcileContext(currentUserId),
      onRetry: () => ref // R63: invalidate the CONTROLLER too, not just the stream
        ..invalidate(conversationMessagesProvider(widget.conversationId))
        ..invalidate(conversationMessagesStateProvider(widget.conversationId)),
    );

    if (widget.embedded) return body;

    return Scaffold(
      appBar: AppBar(title: const Text('Conversation')),
      body: body,
    );
  }
}
