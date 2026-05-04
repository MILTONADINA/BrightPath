import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:tray_manager/tray_manager.dart';
import 'package:window_manager/window_manager.dart';

/// System tray icon for Windows and macOS.
/// Keeps BrightPath accessible when window is closed.
/// Only runs on desktop platforms — no-op on mobile.
class TrayService with TrayListener {
  static final TrayService instance = TrayService._();
  TrayService._();

  bool _initialized = false;
  VoidCallback? _onSyncRequested;

  /// Initialize the system tray. Call once from main.dart after first frame.
  Future<void> initialize({VoidCallback? onSyncRequested}) async {
    if (!Platform.isWindows && !Platform.isMacOS && !Platform.isLinux) return;
    if (_initialized) return;

    _onSyncRequested = onSyncRequested;

    try {
      // Set tray icon — use app icon as placeholder
      await trayManager.setIcon(
        Platform.isWindows ? 'windows/runner/resources/app_icon.ico' : 'macos/Runner/Assets.xcassets/AppIcon.appiconset/app_icon_16.png',
      );

      // Set tooltip
      await trayManager.setToolTip('BrightPath');

      // Context menu
      final menu = Menu(items: [
        MenuItem(key: 'open', label: 'Open BrightPath'),
        MenuItem(key: 'sync', label: 'Sync Now'),
        MenuItem.separator(),
        MenuItem(key: 'quit', label: 'Quit'),
      ],);
      await trayManager.setContextMenu(menu);
      trayManager.addListener(this);

      _initialized = true;
      debugPrint('[TrayService] System tray initialized');
    } catch (e) {
      debugPrint('[TrayService] Failed to initialize (non-fatal): $e');
    }
  }

  @override
  void onTrayIconMouseDown() {
    // Click tray icon → show window
    _showWindow();
  }

  @override
  void onTrayIconRightMouseDown() {
    trayManager.popUpContextMenu();
  }

  @override
  void onTrayMenuItemClick(MenuItem menuItem) {
    switch (menuItem.key) {
      case 'open':
        _showWindow();
      case 'sync':
        _onSyncRequested?.call();
      case 'quit':
        _quit();
    }
  }

  Future<void> _showWindow() async {
    await windowManager.show();
    await windowManager.focus();
  }

  Future<void> _quit() async {
    await trayManager.destroy();
    exit(0);
  }

  void dispose() {
    if (_initialized) {
      trayManager.removeListener(this);
      trayManager.destroy();
    }
  }
}

/// Override window close to minimize to tray instead of quitting.
/// Install as a WindowListener on desktop platforms.
class TrayWindowListener extends WindowListener {
  @override
  void onWindowClose() async {
    // Hide to tray instead of quitting
    await windowManager.hide();
  }
}
