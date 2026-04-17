import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/messages_providers.dart';
import '../../../core/auth/auth_service.dart';
import '../widgets/conversation_list.dart';
import 'conversation_detail_screen.dart';

// ── Mobile view ─────────────────────────────────────────────────────────

class MobileMessagesView extends ConsumerWidget {
  final ValueChanged<String> onConversationTap;

  const MobileMessagesView({super.key, required this.onConversationTap});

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
            onPressed: () {},
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () {},
        child: const Icon(Icons.edit),
      ),
      body: ConversationList(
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

class MasterDetailMessagesView extends ConsumerWidget {
  final String? selectedConversationId;
  final ValueChanged<String> onConversationSelected;
  final bool wideLayout;

  const MasterDetailMessagesView({
    super.key,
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
          SizedBox(
            width: wideLayout ? 360 : 300,
            child: Column(
              children: [
                MasterHeader(theme: theme),
                const Divider(height: 1),
                Expanded(
                  child: ConversationList(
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
          Expanded(
            child: selectedConversationId == null
                ? const EmptyDetail()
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

// ── Master panel header ─────────────────────────────────────────────────

class MasterHeader extends StatelessWidget {
  final ThemeData theme;

  const MasterHeader({super.key, required this.theme});

  @override
  Widget build(BuildContext context) {
    return Container(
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
            onPressed: () {},
          ),
          IconButton(
            icon: const Icon(Icons.edit),
            tooltip: 'New conversation',
            onPressed: () {},
          ),
        ],
      ),
    );
  }
}

// ── Empty detail panel ───────────────────────────────────────────────────

class EmptyDetail extends StatelessWidget {
  const EmptyDetail({super.key});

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
