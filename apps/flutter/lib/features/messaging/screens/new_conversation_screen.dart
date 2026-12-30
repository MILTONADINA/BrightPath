import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/ux/bidi_identifier.dart';
import '../../../core/ux/person_initials.dart';
import '../../../core/ux/person_name_display.dart';
import '../../../l10n/l10n_context.dart';
import '../models/message_models.dart';
import '../providers/messages_providers.dart';
import '../providers/new_conversation_providers.dart';

/// Compose screen — pick a recipient and start a new direct conversation.
///
/// Loads the real list of people the caller may message
/// (GET /conversations/available-teachers), creates the conversation via
/// POST /conversations, or durably queues that create while offline.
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
      final result = await ref.read(conversationStartServiceProvider).start([
        recipient.id,
      ]);
      if (!mounted) return;
      if (result.queuedOffline) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(context.l10n.conversationSavedOffline)),
        );
        if (context.canPop()) {
          context.pop();
        } else {
          context.go('/messages');
        }
        return;
      }
      // Refresh the conversation list so the new thread appears.
      ref.read(conversationsProvider.notifier).refresh();
      // Replace so back returns to the inbox, not this picker.
      context.pushReplacement('/messages/${result.conversationId}');
    } catch (e) {
      debugPrint('[NewConversationScreen] create conversation failed: $e');
      if (!mounted) return;
      setState(() => _creating = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(context.l10n.couldNotStartConversation),
          backgroundColor: Theme.of(context).colorScheme.error,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final recipientsAsync = ref.watch(newConversationRecipientsProvider);
    final mayBeTruncated = ref.watch(recipientDirectoryMayBeTruncatedProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(context.l10n.newConversation)),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              decoration: InputDecoration(
                prefixIcon: const Icon(Icons.search),
                hintText: context.l10n.searchPeople,
                border: const OutlineInputBorder(),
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
                    Icon(
                      Icons.error_outline,
                      size: 48,
                      color: theme.colorScheme.error,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      context.l10n.failedLoadPeople,
                      style: theme.textTheme.titleMedium,
                    ),
                    const SizedBox(height: 8),
                    FilledButton(
                      onPressed: () =>
                          ref.invalidate(newConversationRecipientsProvider),
                      child: Text(context.l10n.retry),
                    ),
                  ],
                ),
              ),
              data: (recipients) {
                final filtered = _query.isEmpty
                    ? recipients
                    : recipients
                          .where(
                            (r) =>
                                r.displayName.toLowerCase().contains(_query) ||
                                r.email.toLowerCase().contains(_query),
                          )
                          .toList();
                if (filtered.isEmpty) {
                  return Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.people_outline,
                          size: 56,
                          color: theme.colorScheme.onSurfaceVariant.withValues(
                            alpha: 0.4,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          mayBeTruncated
                              ? 'The school directory is incomplete. Reconnect '
                                    'or ask an administrator to narrow the list.'
                              : recipients.isEmpty
                              ? context.l10n.noOneAvailable
                              : context.l10n.noMatches,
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
                      // Feature 40 US-40.3: grapheme-safe initials, the
                      // whole (possibly single-part) name, and the e-mail
                      // isolated as a Latin identifier.
                      leading: ExcludeSemantics(
                        child: CircleAvatar(
                          child: Text(personInitials(r.displayName)),
                        ),
                      ),
                      title: PersonNameText(r.displayName),
                      subtitle: r.email.isNotEmpty
                          ? Text(
                              isolatedInline(r.email),
                              semanticsLabel: sanitizeIdentifier(r.email),
                            )
                          : null,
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
