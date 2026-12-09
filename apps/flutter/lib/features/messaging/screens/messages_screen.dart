import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/responsive/responsive_builder.dart';
import 'messages_screen_views.dart';

/// Messages screen — inbox with conversation list.
///
/// Layout:
/// - Mobile  : list-only -> navigate to ConversationDetailScreen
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
      mobile: (_) => MobileMessagesView(
        onConversationTap: (id) => context.push('/messages/$id'),
      ),
      tablet: (_) => MasterDetailMessagesView(
        selectedConversationId: _selectedConversationId,
        onConversationSelected: (id) =>
            setState(() => _selectedConversationId = id),
      ),
      desktop: (_) => MasterDetailMessagesView(
        selectedConversationId: _selectedConversationId,
        onConversationSelected: (id) =>
            setState(() => _selectedConversationId = id),
        wideLayout: true,
      ),
    );
  }
}
