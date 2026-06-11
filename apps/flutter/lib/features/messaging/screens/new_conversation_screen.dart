import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../models/message_models.dart';
import '../providers/messages_providers.dart';

/// Compose screen — pick a recipient and start a new direct conversation.
///
/// Loads the real list of people the caller may message
/// (GET /conversations/available-teachers), creates the conversation via
/// POST /conversations, then replaces this route with the conversation detail.
class NewConversationScreen extends ConsumerStatefulWidget {
  const NewConversationScreen({super.key});

  @override
  ConsumerState<NewConversationScreen> createState() =>
      _NewConversationScreenState();
}

class _NewConversationScreenState extends ConsumerState<NewConversationScreen> {
  bool _creating = false;
  String _query = '';

  Future<void> _startConversation(MessageRecipient recipient) async {
    if (_creating) return;
    setState(() => _creating = true);
    try {
      final repo = ref.read(messagesRepositoryProvider);
      final conversationId = await repo.createConversation(
        participantIds: [recipient.id],
      );
      // Refresh the conversation list so the new thread appears.
      ref.read(conversationsProvider.notifier).refresh();
      if (!mounted) return;
      // Replace so back returns to the inbox, not this picker.
      context.pushReplacement('/messages/$conversationId');
    } catch (e) {
      debugPrint('[NewConversationScreen] create conversation failed: $e');
      if (!mounted) return;
      setState(() => _creating = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Could not start conversation'),
          backgroundColor: Theme.of(context).colorScheme.error,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final recipientsAsync = ref.watch(availableRecipientsProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('New conversation')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search),
                hintText: 'Search people',
                border: OutlineInputBorder(),
                isDense: true,
              ),
              onChanged: (v) => setState(() => _query = v.trim().toLowerCase()),
            ),
          ),
          if (_creating) const LinearProgressIndicator(),
          Expanded(
            child: recipientsAsync.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (error, _) => Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.error_outline,
                        size: 48, color: theme.colorScheme.error,),
                    const SizedBox(height: 12),
                    Text('Failed to load people',
                        style: theme.textTheme.titleMedium,),
                    const SizedBox(height: 8),
                    FilledButton(
                      onPressed: () =>
                          ref.invalidate(availableRecipientsProvider),
                      child: const Text('Retry'),
                    ),
                  ],
                ),
              ),
              data: (recipients) {
                final filtered = _query.isEmpty
                    ? recipients
                    : recipients
                        .where((r) =>
                            r.displayName.toLowerCase().contains(_query) ||
                            r.email.toLowerCase().contains(_query),)
                        .toList();
                if (filtered.isEmpty) {
                  return Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.people_outline,
                          size: 56,
                          color: theme.colorScheme.onSurfaceVariant
                              .withValues(alpha: 0.4),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          recipients.isEmpty
                              ? 'No one available to message'
                              : 'No matches',
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: theme.colorScheme.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  );
                }
                return ListView.separated(
                  itemCount: filtered.length,
                  separatorBuilder: (_, __) => const Divider(height: 1),
                  itemBuilder: (context, index) {
                    final r = filtered[index];
                    return ListTile(
                      leading: CircleAvatar(
                        child: Text(
                          r.displayName.isNotEmpty
                              ? r.displayName[0].toUpperCase()
                              : '?',
                        ),
                      ),
                      title: Text(r.displayName),
                      subtitle: r.email.isNotEmpty ? Text(r.email) : null,
                      enabled: !_creating,
                      onTap: () => _startConversation(r),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
