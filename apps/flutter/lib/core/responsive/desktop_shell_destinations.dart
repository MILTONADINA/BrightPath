import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// Navigation destination model shared between bottom nav and side rail.
class AppDestination {
  final String label;
  final IconData icon;
  final IconData selectedIcon;
  final String route;

  const AppDestination({
    required this.label,
    required this.icon,
    required this.selectedIcon,
    required this.route,
  });
}

/// Canonical list of top-level destinations.
const appDestinations = [
  AppDestination(
    label: 'Home',
    icon: Icons.home_outlined,
    selectedIcon: Icons.home,
    route: '/home',
  ),
  AppDestination(
    label: 'Attendance',
    icon: Icons.checklist_outlined,
    selectedIcon: Icons.checklist,
    route: '/attendance',
  ),
  AppDestination(
    label: 'Grades',
    icon: Icons.grade_outlined,
    selectedIcon: Icons.grade,
    route: '/grades',
  ),
  AppDestination(
    label: 'Messages',
    icon: Icons.message_outlined,
    selectedIcon: Icons.message,
    route: '/messages',
  ),
  AppDestination(
    label: 'Timetable',
    icon: Icons.schedule_outlined,
    selectedIcon: Icons.schedule,
    route: '/timetable',
  ),
];

/// Keyboard shortcut intent used by Actions to navigate.
class NavigateIntent extends Intent {
  final int index;
  const NavigateIntent(this.index);
}

LogicalKeyboardKey _digitKey(int n) {
  const keys = [
    LogicalKeyboardKey.digit1,
    LogicalKeyboardKey.digit2,
    LogicalKeyboardKey.digit3,
    LogicalKeyboardKey.digit4,
    LogicalKeyboardKey.digit5,
  ];
  return keys[n - 1];
}

/// Map keyboard shortcuts: Ctrl+1…Ctrl+5 → destinations 0…4
final shellShortcutMap = {
  for (int i = 0; i < appDestinations.length; i++)
    LogicalKeySet(LogicalKeyboardKey.control, _digitKey(i + 1)):
        NavigateIntent(i),
};
