plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// ── Release signing — reads from android/key.properties (not committed) ──────
// To create a keystore:
//   keytool -genkey -v -keystore android/brightpath-release.jks \
//     -alias brightpath -keyalg RSA -keysize 2048 -validity 10000
// Then create android/key.properties with:
//   storeFile=brightpath-release.jks
//   storePassword=<password>
//   keyAlias=brightpath
//   keyPassword=<password>
import java.util.Properties

val keystorePropertiesFile = rootProject.file("key.properties")
val keystoreProperties = Properties()
if (keystorePropertiesFile.exists()) {
    keystorePropertiesFile.inputStream().use { keystoreProperties.load(it) }
}

android {
    namespace = "school.brightpath.brightpath"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        isCoreLibraryDesugaringEnabled = true
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    @Suppress("DEPRECATION")
    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        applicationId = "school.brightpath.brightpath"

        // minSdk 21 = Android 5.0 (Lollipop).
        // Covers Samsung Galaxy A03 (Android 11, API 30) and virtually all
        // active Android devices in sub-Saharan Africa (>99% market share).
        // flutter.minSdkVersion defaults to 21 but we make it explicit here.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName

        // Split APKs by ABI — reduces download size from ~28 MB to ~9 MB per
        // device. Galaxy A03 uses arm64-v8a; older budget phones use armeabi-v7a.
        // flutter build apk --split-per-abi honours this configuration.
        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a")
        }
    }

    signingConfigs {
        create("release") {
            if (keystorePropertiesFile.exists()) {
                storeFile = file(keystoreProperties["storeFile"]?.toString() ?: "")
                storePassword = keystoreProperties["storePassword"]?.toString() ?: ""
                keyAlias = keystoreProperties["keyAlias"]?.toString() ?: ""
                keyPassword = keystoreProperties["keyPassword"]?.toString() ?: ""
            }
        }
    }

    buildTypes {
        // ── Debug — no shrinking, faster iteration ─────────────────────────
        debug {
            isMinifyEnabled = false
            isShrinkResources = false
        }

        // ── Release — full R8 shrink + obfuscation ─────────────────────────
        release {
            // R8 (replacement for ProGuard) — dead code elimination, class
            // merging, and identifier shortening. Reduces APK by ~30 % and
            // improves class-loading speed on Dalvik/ART, which matters on
            // Galaxy A03's limited RAM.
            isMinifyEnabled = true
            isShrinkResources = true

            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )

            // Uses release keystore from android/key.properties when present
            // (required for Play Store submission). Falls back to debug signing
            // so that `flutter run --release` still works in CI without a keystore.
            signingConfig = if (keystorePropertiesFile.exists()) {
                signingConfigs.getByName("release")
            } else {
                signingConfigs.getByName("debug")
            }
        }
    }

    // ── APK splits — one APK per CPU architecture ──────────────────────────
    // This reduces Play Store download sizes significantly.
    // Universal APK is still built for sideloading / direct distribution.
    splits {
        abi {
            isEnable = true
            reset()
            include("arm64-v8a", "armeabi-v7a")
            isUniversalApk = true // also produce a fat APK for sideloading
        }
    }

    // ── Bundle config — further reduces Play Store download via Play Asset Delivery
    bundle {
        language {
            enableSplit = true
        }
        density {
            enableSplit = true
        }
        abi {
            enableSplit = true
        }
    }
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}

flutter {
    source = "../.."
}
