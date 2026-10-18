import Flutter
import UIKit

class SceneDelegate: FlutterSceneDelegate {
  override func sceneWillEnterForeground(_ scene: UIScene) {
    // With scenes enabled, iOS delivers foreground transitions here instead of
    // guaranteeing UIApplicationDelegate.applicationWillEnterForeground.
    (UIApplication.shared.delegate as? AppDelegate)?
      .retryKeychainAccessibilityMigration()
    super.sceneWillEnterForeground(scene)
  }
}
