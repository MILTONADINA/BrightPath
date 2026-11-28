package school.brightpath.brightpath

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // ADR-012 D4: one method, one closed-vocabulary string, no arguments.
        val probe = KeyHardwareProbe(applicationContext)
        MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            KeyHardwareProbe.CHANNEL,
        ).setMethodCallHandler { call, result ->
            if (call.method == KeyHardwareProbe.METHOD) {
                result.success(probe.securityLevel())
            } else {
                result.notImplemented()
            }
        }
    }
}
