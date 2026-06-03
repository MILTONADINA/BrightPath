# BrightPath ProGuard / R8 rules
#
# Flutter engine and Dart runtime must not be touched.
-keep class io.flutter.** { *; }
-keep class io.flutter.embedding.** { *; }
-dontwarn io.flutter.**

# Keep Supabase classes used by reflection / Kotlin serialisation.
-keep class io.github.jan.supabase.** { *; }
-dontwarn io.github.jan.supabase.**

# Firebase — FCM and Analytics
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.** { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**

# Dio / OkHttp — HTTP networking
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class okhttp3.** { *; }
-keep interface okhttp3.** { *; }

# flutter_secure_storage — uses Android Keystore reflection
-keep class com.it_nomads.fluttersecurestorage.** { *; }
-dontwarn com.it_nomads.fluttersecurestorage.**

# workmanager — background task runner
-keep class be.tramckrijte.workmanager.** { *; }
-dontwarn be.tramckrijte.workmanager.**

# Kotlin metadata (required for some Kotlin-native libs)
-keepattributes *Annotation*
-keepattributes RuntimeVisibleAnnotations
-keepattributes Signature
-keepattributes InnerClasses
-keepattributes EnclosingMethod

# Do not obfuscate class names that appear in stack traces so crash reports
# are readable in Firebase Crashlytics / Sentry without a mapping file upload.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
