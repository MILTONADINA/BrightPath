import 'package:material_ui/material_ui.dart';

import '../data/attendance_configured_roster.dart';
import '../data/attendance_session_options.dart';

typedef AttendanceSessionBuilder = Widget Function(String sessionId);

/// Loading, none, one, several, offline and refused. Selecting never posts;
/// the existing roster loader revalidates the choice against current policy.
class AttendanceSessionChooser extends StatefulWidget {
  const AttendanceSessionChooser({
    required this.load,
    required this.online,
    required this.builder,
    super.key,
  });
  final Future<List<AttendanceSessionOption>> Function() load;
  final bool online;
  final AttendanceSessionBuilder builder;

  @override
  State<AttendanceSessionChooser> createState() => _ChooserState();
}

class _ChooserState extends State<AttendanceSessionChooser> {
  List<AttendanceSessionOption>? _options;
  String? _message;
  String? _selected;
  int _generation = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(AttendanceSessionChooser oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Do not discard marks already being edited on a connectivity change.
    if (oldWidget.online != widget.online && _selected == null) _load();
  }

  Future<void> _load() async {
    final generation = ++_generation;
    setState(() {
      _options = null;
      _message = null;
    });
    if (!widget.online) return;
    try {
      final options = await widget.load();
      if (!mounted || generation != _generation || !widget.online) return;
      setState(() => _options = options);
    } catch (error) {
      if (!mounted || generation != _generation || !widget.online) return;
      setState(
        () => _message = attendanceErrorCode(error) ==
                'ATTENDANCE_POLICY_NOT_CONFIGURED'
            ? 'Your school has not published attendance sessions.'
            : 'Attendance sessions could not be loaded. Access may be refused. '
                'Nothing was opened. Try again.',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_selected != null) return widget.builder(_selected!);
    final message = !widget.online
        ? 'Reconnect to choose an attendance session. Nothing was opened.'
        : _message ??
            (_options?.isEmpty == true
                ? 'Your school has no configured attendance sessions.'
                : null);
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        Text(
          'Choose attendance session',
          style: Theme.of(context).textTheme.titleLarge,
        ),
        const SizedBox(height: 16),
        if (message != null) ...[
          Text(message),
          TextButton(onPressed: _load, child: const Text('Retry')),
        ] else if (_options == null)
          const Center(child: CircularProgressIndicator())
        else
          for (final option in _options!)
            FilledButton(
              onPressed: () {
                if (widget.online) setState(() => _selected = option.id);
              },
              child: Text(option.label),
            ),
      ],
    );
  }
}
