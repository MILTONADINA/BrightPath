import Flutter
import UIKit
import workmanager_apple

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // The sync isolate uses secure storage and SQLite, so registering only the
    // Workmanager plugin leaves the callback alive but unable to drain its queue.
    WorkmanagerPlugin.setPluginRegistrantCallback {
      GeneratedPluginRegistrant.register(with: $0)
    }
    // Dart submits this exact identifier through BGTaskScheduler; without a
    // launch handler iOS accepts no work and the offline queue waits for foreground.
    WorkmanagerPlugin.registerPeriodicTask(
      withIdentifier: "brightpath.backgroundSync",
      frequency: NSNumber(value: 15 * 60)
    )
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
  }
}
