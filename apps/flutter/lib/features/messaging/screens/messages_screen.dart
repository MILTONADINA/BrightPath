import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../models/message_models.dart';
import '../providers/messages_providers.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/responsive/responsive_builder.dart';
import 'conversation_detail_screen.dart';

/// Messages screen — inbox with conversation list.
///
/// Layout:
/// - Mobile  : list-only → navigate to ConversationDetailScreen
/// - Tablet / Desktop : master-detail side by side
class MessagesScreen extends ConsumerStatefulWidget {
  const MessagesScreen({super.key});

  @override
  ConsumerState<MessagesScreen> createState() => _MessagesScreenState();
}

class _MessagesScreenState extends ConsumerState<MessagesScreen> {
  String? _selectedConversationId;

  @override
  Widget build(BuildContext context) {
    return ResponsiveBuilder(
      mobile: (_) => _MobileMessagesView(
        onConversationTap: (id) => context.push('/messages/$id'),
      ),
      tablet: (_) => _MasterDetailMessagesView(
        selectedConversationId: _selectedConversationId,
        onConversationSelected: (id) =>
            setState(() => _selectedConversationId = id),
      ),
      desktop: (_) => _MasterDetailMessagesView(
        selectedConversationId: _selectedConversationId,
        onConversationSelected: (id) =>
            setState(() => _selectedConversationId = id),
        wideLayout: true,
      ),
    );
  }
}

// ── Mobile view ─────────────────────────────────────────────────────────

class _MobileMessagesView extends ConsumerWidget {
  final ValueChanged<String> onConversationTap;

  const _MobileMessagesView({required this.onConversationTap});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final conversationsAsync = ref.watch(conversationsProvider);
    final authState = ref.watch(authProvider);
    final currentUserId = authState.user?.id ?? '';

    return Scaffold(
      appBar: AppBar(
        title: const Text('Messages'),
        actions: [
          IconButton(
            icon: const Icon(Icons.search),
            onPressed: () {
              // TODO: Search conversations
            },
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () {
          // TODO: Compose new conversation
        },
        child: const Icon(Icons.edit),
      ),
      body: _ConversationList(
        conversationsAsync: conversationsAsync,
        currentUserId: currentUserId,
        selectedId: null,
        onTap: onConversationTap,
        onRefresh: () => ref.read(conversationsProvider.notifier).refresh(),
      ),
    );
  }
}

// ── Master-detail view (tablet / desktop) ───────────────────────────────

class _MasterDetailMessagesView extends ConsumerWidget {
  final String? selectedConversationId;
  final ValueChanged<String> onConversationSelected;

  /// true = wider master panel + more padding for desktop
  final bool wideLayout;

  const _MasterDetailMessagesView({
    required this.selectedConversationId,
    required this.onConversationSelected,
    this.wideLayout = false,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final conversationsAsync = ref.watch(conversationsProvider);
    final authState = ref.watch(authProvider);
    final currentUserId = authState.user?.id ?? '';
    final theme = Theme.of(context);

    return Scaffold(
      body: Row(
        children: [
          // Master: conversation list
          SizedBox(
            width: wideLayout ? 360 : 300,
            child: Column(
              children: [
                // Header
                Container(
                  height: 56,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  alignment: Alignment.centerLeft,
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Messages',
                          style: theme.textTheme.titleLarge
                              ?.copyWith(fontWeight: FontWeight.bold),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.search),
                        onPressed: () {
                          // TODO: Search conversations
                        },
                      ),
                      IconButton(
                        icon: const Icon(Icons.edit),
                        tooltip: 'New conversation',
                        onPressed: () {
                          // TODO: Compose new conversation
                        },
                      ),
                    ],
                  ),
                ),
                const Divider(height: 1),
                Expanded(
                  child: _ConversationList(
                    conversationsAsync: conversationsAsync,
                    currentUserId: currentUserId,
                    selectedId: selectedConversationId,
                    onTap: onConversationSelected,
                    onRefresh: () =>
                        ref.read(conversationsProvider.notifier).refresh(),
                  ),
                ),
              ],
            ),
          ),

          const VerticalDivider(width: 1, thickness: 1),

          // Detail: conversation or empty state
          Expanded(
            child: selectedConversationId == null
                ? const _EmptyDetail()
                : ConversationDetailScreen(
                    conversationId: selectedConversationId!,
                    embedded: true,
                  ),
          ),
        ],
      ),
    );
  }
}

// ── Shared conversation list ─────────────────────────────────────────────

class _ConversationList extends ConsumerWidget {
  final AsyncValue<List<Conversation>> conversationsAsync;
  final String currentUserId;
  final String? selectedId;
  final ValueChanged<String> onTap;
  final Future<void> Function() onRefresh;

  const _ConversationList({
    required this.conversationsAsync,
    required this.currentUserId,
    required this.selectedId,
    required this.onTap,
    required this.onRefresh,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return RefreshIndicator(
      onRefresh: onRefresh,
      child: conversationsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => _ErrorView(
          error: error,
          onRetry: onRefresh,
        ),
        data: (conversations) {
          if (conversations.isEmpty) {
            return const _EmptyConversations();
          }
          return ListView.builder(
            itemCount: conversations.length,
            itemBuilder: (context, index) {
              final conv = conversations[index];
              return _ConversationTile(
                conversation: conv,
                currentUserId: currentUserId,
                isSelected: conv.id == selectedId,
                onTap: () => onTap(conv.id),
              );
            },
          );
        },
      ),
    );
  }
}

// ── Empty detail panel ───────────────────────────────────────────────────

class _EmptyDetail extends StatelessWidget {
  const _EmptyDetail();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.chat_bubble_outline,
            size: 56,
            color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.4),
          ),
          const SizedBox(height: 12),
          Text(
            'Select a conversation',
            style: theme.textTheme.bodyMedium?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

// ── Conversation tile ────────────────────────────────────────────────────

class _ConversationTile extends StatelessWidget {
  final Conversation conversation;
  final String currentUserId;
  final bool isSelected;
  final VoidCallback onTap;

  const _ConversationTile({
    required this.conversation,
    required this.currentUserId,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final hasUnread = conversation.unreadCount > 0;
    final displayName = conversation.displayName(currentUserId);
    final initials = _getInitials(displayName);
    final lastMsg = conversation.lastMessage?.content ?? 'No messages yet';
    final timeAgo = conversation.lastMessageAt != null
        ? _formatTimeAgo(conversation.lastMessageAt!)
        : '';

    return Material(
      color: isSelected ? theme.colorScheme.primaryContainer : Colors.transparent,
      child: ListTile(
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        leading: CircleAvatar(
          backgroundColor: hasUnread
              ? theme.colorScheme.primary
              : theme.colorScheme.surfaceContainerHighest,
          child: Text(
            initials,
            style: TextStyle(
              color: hasUnread ? Colors.white : theme.colorScheme.onSurface,
              fontSize: 14,
            ),
          ),
        ),
        title: Text(
          displayName,
          style: theme.textTheme.bodyLarge?.copyWith(
            fontWeight:
                hasUnread ? FontWeight.bold : FontWeight.normal,
          ),
        ),
        subtitle: Text(
          lastMsg,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: theme.textTheme.bodySmall?.copyWith(
            color: hasUnread
                ? theme.colorScheme.onSurface
                : theme.colorScheme.onSurfaceVariant,
          ),
        ),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(
              timeAgo,
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
                fontSize: 11,
              ),
            ),
            if (hasUnread) ...[
              const SizedBox(height: 4),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: theme.colorScheme.primary,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  '${conversation.unreadCount}',
                  style:
                      const TextStyle(color: Colors.white, fontSize: 11),
                ),
              ),
            ],
          ],
        ),
        onTap: onTap,
      ),
    );
  }

  String _getInitials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.length >= 2) {
      return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
    }
    return name.isNotEmpty ? name[0].toUpperCase() : '?';
  }

  String _formatTimeAgo(DateTime dateTime) {
    final diff = DateTime.now().difference(dateTime);
    if (diff.inMinutes < 1) return 'now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m';
    if (diff.inHours < 24) return '${diff.inHours}h';
    if (diff.inDays < 7) return '${diff.inDays}d';
    return '${dateTime.day}/${dateTime.month}';
  }
}

// ── Empty / error states ─────────────────────────────────────────────────

class _EmptyConversations extends StatelessWidget {
  const _EmptyConversations();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.chat_bubble_outline,
              size: 64,
              color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.5),
            ),
            const SizedBox(height: 16),
            Text('No conversations yet', style: theme.textTheme.titleMedium),
            const SizedBox(height: 8),
            Text(
              'Start a new conversation using the compose button',
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

class _ErrorView extends StatelessWidget {
  final Object error;
  final Future<void> Function() onRetry;

  const _ErrorView({required this.error, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.error_outline, size: 48, color: theme.colorScheme.error),
            const SizedBox(height: 16),
            Text('Failed to load conversations',
                style: theme.textTheme.titleMedium),
            const SizedBox(height: 8),
            Text(
              error.toString(),
              style: theme.textTheme.bodySmall,
              textAlign: TextAlign.center,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh),
              label: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }
}
