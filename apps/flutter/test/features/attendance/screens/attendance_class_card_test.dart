import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_class_card.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';

AttendanceClassItem _makeClass({
  String id = 'cls-1',
  String name = 'Grade 5A',
  String subject = 'Mathematics',
  int students = 30,
  String time = '08:00 AM',
  bool marked = false,
}) {
  return AttendanceClassItem(
    id: id,
    name: name,
    subject: subject,
    students: students,
    time: time,
    marked: marked,
  );
}

Widget _buildCard(
  AttendanceClassItem item, {
  bool isSelected = false,
  VoidCallback? onTap,
}) {
  return MaterialApp(
    home: Scaffold(
      body: AttendanceClassCard(
        classItem: item,
        isSelected: isSelected,
        onTap: onTap,
      ),
    ),
  );
}

void main() {
  group('AttendanceClassCard', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass()));
      expect(find.byType(AttendanceClassCard), findsOneWidget);
    });

    testWidgets('displays class name', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(name: 'Grade 6B')));
      expect(find.text('Grade 6B'), findsOneWidget);
    });

    testWidgets('displays subject and capacity in subtitle', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(
        subject: 'Science',
        students: 25,
        time: '10:00 AM',
      ),),);
      expect(find.textContaining('Science'), findsOneWidget);
      // `students` carries the class capacity (GET /classes has no enrollment
      // count) — the card labels it honestly instead of "25 students".
      expect(find.textContaining('capacity 25'), findsOneWidget);
      expect(find.textContaining('10:00 AM'), findsOneWidget);
    });

    testWidgets('skips empty subtitle parts (no dangling separators)',
        (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(
        subject: '',
        students: 0,
        time: '',
      ),),);
      expect(find.textContaining('·'), findsNothing);
      expect(find.textContaining('capacity'), findsNothing);
    });

    testWidgets('shows Done badge when marked', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(marked: true)));
      expect(find.text('Done'), findsOneWidget);
    });

    testWidgets('does not show Done badge when not marked', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(marked: false)));
      expect(find.text('Done'), findsNothing);
    });

    testWidgets('shows check_circle_outline icon when marked', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(marked: true)));
      final icons = tester
          .widgetList<Icon>(find.byIcon(Icons.check_circle_outline))
          .toList();
      expect(icons.any((icon) => icon.size == null || icon.size == 24), isTrue);
    });

    testWidgets('shows checklist icon when not marked', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(marked: false)));
      expect(find.byIcon(Icons.checklist), findsOneWidget);
    });

    testWidgets('shows chevron_right when not marked', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(marked: false)));
      expect(find.byIcon(Icons.chevron_right), findsOneWidget);
    });

    testWidgets('calls onTap when tapped', (tester) async {
      var tapped = false;
      await tester.pumpWidget(_buildCard(
        _makeClass(marked: false),
        onTap: () => tapped = true,
      ),);
      await tester.tap(find.byType(InkWell));
      await tester.pump();
      expect(tapped, isTrue);
    });

    testWidgets('isSelected changes card color', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(), isSelected: true));
      final card = tester.widget<Card>(find.byType(Card));
      // Card color should be set to primaryContainer when selected.
      expect(card.color, isNotNull);
    });

    testWidgets('unselected card has null color', (tester) async {
      await tester.pumpWidget(_buildCard(_makeClass(), isSelected: false));
      final card = tester.widget<Card>(find.byType(Card));
      expect(card.color, isNull);
    });
  });

  group('AttendanceClassList', () {
    List<AttendanceClassItem> makeClasses() => [
          _makeClass(id: 'c1', name: 'Class A', marked: false),
          _makeClass(id: 'c2', name: 'Class B', marked: true),
        ];

    Widget buildList({
      List<AttendanceClassItem>? classes,
      String? selectedId,
      Widget? dateHeader,
      ValueChanged<AttendanceClassItem>? onTap,
    }) {
      return MaterialApp(
        home: Scaffold(
          body: AttendanceClassList(
            classes: classes ?? makeClasses(),
            selectedId: selectedId,
            onTap: onTap ?? (_) {},
            dateHeader: dateHeader,
          ),
        ),
      );
    }

    testWidgets('renders all class cards', (tester) async {
      await tester.pumpWidget(buildList());
      expect(find.byType(AttendanceClassCard), findsNWidgets(2));
    });

    testWidgets('shows date header when provided', (tester) async {
      await tester.pumpWidget(buildList(
        dateHeader: const Text('Today — Apr 15, 2026'),
      ),);
      expect(find.text('Today — Apr 15, 2026'), findsOneWidget);
    });

    testWidgets('does not show header when dateHeader is null', (tester) async {
      await tester.pumpWidget(buildList(dateHeader: null));
      // No text outside the cards
      expect(find.text('Today — Apr 15, 2026'), findsNothing);
    });

    testWidgets('passes correct selectedId to cards', (tester) async {
      await tester.pumpWidget(buildList(selectedId: 'c1'));
      final cards = tester.widgetList<AttendanceClassCard>(
        find.byType(AttendanceClassCard),
      ).toList();
      expect(cards[0].isSelected, isTrue);
      expect(cards[1].isSelected, isFalse);
    });

    testWidgets('marked card has null onTap (disabled)', (tester) async {
      await tester.pumpWidget(buildList());
      final cards = tester.widgetList<AttendanceClassCard>(
        find.byType(AttendanceClassCard),
      ).toList();
      // c2 is marked, onTap should be null
      expect(cards[1].onTap, isNull);
    });

    testWidgets('unmarked card has non-null onTap', (tester) async {
      await tester.pumpWidget(buildList());
      final cards = tester.widgetList<AttendanceClassCard>(
        find.byType(AttendanceClassCard),
      ).toList();
      expect(cards[0].onTap, isNotNull);
    });
  });
}
