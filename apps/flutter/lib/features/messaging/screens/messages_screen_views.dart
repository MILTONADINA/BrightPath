import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../l10n/l10n_context.dart';
import '../providers/messages_providers.dart';
import '../../../core/auth/auth_service.dart';
import '../repositories/capped_list_result.dart';
import '../widgets/conversation_list.dart';
import 'conversation_detail_screen.dart';

// ── Mobile view ─────────────────────────────────────────────────────────

class MobileMessagesView extends ConsumerWidget {
  final ValueChanged<String> onConversationTap;

  const MobileMessagesView({super.key, required this.onConversationTap});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final conversationsAsync = ref.watch(conversationsProvider);
    final mayBeTruncated = ref.watch(conversationsMayBeTruncatedProvider);
    final authState = ref.watch(authProvider);
    final currentUserId = authState.user?.id ?? '';

    return Scaffold(
      appBar: AppBar(
        title: Text(context.l10n.messages),
      ),
      floatingActionButton: FloatingActionButton(
        tooltip: context.l10n.newConversation,
        onPressed: () => context.push('/messages/new'),
        child: const Icon(Icons.edit),
      ),
      body: Column(
        children: [
          if (mayBeTruncated) const ConversationCompletenessNotice(),
          Expanded(
            child: ConversationList(
              conversationsAsync: conversationsAsync,
              currentUserId: currentUserId,
              selectedId: null,
              onTap: onConversationTap,
              onRefresh: () =>
                  ref.read(conversationsProvider.notifier).refresh(),
            ),
          ),
        ],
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
    final mayBeTruncated = ref.watch(conversationsMayBeTruncatedProvider);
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
                if (mayBeTruncated) const ConversationCompletenessNotice(),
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

class ConversationCompletenessNotice extends StatelessWidget {
  const ConversationCompletenessNotice({super.key});

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        color: Theme.of(context).colorScheme.tertiaryContainer,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        child: Text(
          context.l10n.partialResultsNotice(conversationListServerCap),
          style: Theme.of(context).textTheme.bodySmall,
        ),
      );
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
              context.l10n.messages,
              style: theme.textTheme.titleLarge
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.edit),
            tooltip: context.l10n.newConversation,
            onPressed: () => context.push('/messages/new'),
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
            context.l10n.selectConversation,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}
