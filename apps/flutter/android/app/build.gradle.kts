plugins {
    id("com.android.application")
    id("com.google.gms.google-services")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// ── Release signing — reads from android/key.properties (not committed) ──────
// storeFile below is resolved by file() relative to THIS module (android/app),
// so the keystore must live in android/app/ — not android/, which an earlier
// version of this comment claimed and which fails with
// "Keystore file ... not found for signing config 'release'".
//
// To create a keystore:
//   cd android/app && keytool -genkey -v -keystore brightpath-release.jks \
//     -alias brightpath -keyalg RSA -keysize 2048 -validity 10000
// Then create android/key.properties with:
//   storeFile=brightpath-release.jks
//   storePassword=<password>
//   keyAlias=brightpath
//   keyPassword=<password>
//
// Both files are gitignored — never commit either. Back the .jks up OFF this
// machine: without Play App Signing, losing it means you can never publish an
// update to the existing Play listing again. Prefer enabling Play App Signing
// (Play Console → Release → Setup → App integrity), which demotes this key to a
// resettable UPLOAD key and lets Google hold the real app-signing key.
import java.util.Properties

val keystorePropertiesFile = rootProject.file("key.properties")
val keystoreProperties = Properties()
if (keystorePropertiesFile.exists()) {
    keystorePropertiesFile.inputStream().use { keystoreProperties.load(it) }
}
val requiredSigningKeys = listOf("storeFile", "storePassword", "keyAlias", "keyPassword")
val releaseStoreFile = keystoreProperties["storeFile"]
    ?.toString()
    ?.takeIf { it.isNotBlank() }
    ?.let { project.file(it) }
val releaseSigningConfigured = requiredSigningKeys.all {
    !keystoreProperties[it]?.toString().isNullOrBlank()
} && releaseStoreFile?.isFile == true
val allowNonPublishableRelease =
    System.getenv("BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE")
        ?.equals("true", ignoreCase = true) == true
val requestedReleaseTask = gradle.startParameter.taskNames.any {
    it.contains("release", ignoreCase = true)
}

if (requestedReleaseTask && !releaseSigningConfigured && !allowNonPublishableRelease) {
    throw GradleException(
        "Release signing is not configured. Provide android/key.properties and its keystore, " +
            "or set BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE=true only for a compile check.",
    )
}

extensions.configure<com.android.build.api.dsl.ApplicationExtension> {
    namespace = "school.brightpath.brightpath"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        isCoreLibraryDesugaringEnabled = true
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }


    defaultConfig {
        applicationId = "school.brightpath.brightpath"

        // flutter.minSdkVersion resolves to 24 (Android 7.0) under
        // Flutter 3.41.x — covers the Samsung Galaxy A03 (API 30) target and
        // ~98% of active Android devices in sub-Saharan Africa. (FLT-5: the
        // old comment claimed API 21, stale since the Flutter 3.41 bump.)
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
            if (releaseSigningConfigured) {
                storeFile = releaseStoreFile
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

            // A normal release build must be publishable. Local/CI compile checks
            // may explicitly opt into a debug-signed, non-publishable artifact.
            signingConfig = when {
                releaseSigningConfigured -> signingConfigs.getByName("release")
                allowNonPublishableRelease -> signingConfigs.getByName("debug")
                else -> null
            }
        }
    }

    // ── APK splits — one APK per CPU architecture ──────────────────────────
    // For DIRECT distribution (sideloading, APK download) only. Play delivers
    // from the AAB, whose bundle{} block below already splits per-ABI — so
    // these splits do nothing for Play Store download size despite what an
    // earlier version of this comment claimed.
    //
    // They MUST be off when assembling a bundle. Left enabled, `bundleRelease`
    // emits one shrunk-resources file per ABI and dies with
    //   "Multiple shrunk-resources files found ... Please disable building
    //    multiple APKs when building an Android app bundle"
    // (https://issuetracker.google.com/402800800). That made `flutter build
    // appbundle` impossible, i.e. the app could not be uploaded to Play at all,
    // while `flutter build apk` kept working — so nothing caught it.
    val isBundleBuild = gradle.startParameter.taskNames.any {
        it.contains("bundle", ignoreCase = true)
    }
    splits {
        abi {
            isEnable = !isBundleBuild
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

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}

flutter {
    source = "../.."
}
