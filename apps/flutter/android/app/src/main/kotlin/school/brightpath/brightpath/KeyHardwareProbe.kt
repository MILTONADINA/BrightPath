package school.brightpath.brightpath

import android.content.Context
import android.os.Build
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import java.security.Key
import java.security.KeyFactory
import java.security.KeyStore
import java.security.PrivateKey
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory

/**
 * ADR-012 section 3 (Android) and device tier D4: the security level of the
 * Android Keystore key that protects the app's secure-storage entry.
 *
 * Which key. The app passes no AndroidOptions to flutter_secure_storage
 * 10.3.1 (pubspec.lock), so the plugin defaults apply: key cipher
 * RSA_ECB_OAEPwithSHA_256andMGF1Padding, storage cipher AES_GCM_NoPadding, no
 * storage namespace. The plugin keeps a random AES data key in its own
 * SharedPreferences, wrapped by an RSA key pair held in the Android Keystore
 * under "<package>.FlutterSecureStoragePluginKeyOAEP"
 * (KeyCipherImplementationRSAOAEP.createKeyAlias). That RSA private key is
 * the only Keystore-held secret between the entry at rest and its plaintext,
 * so it is the key probed here: the real key, not a proxy. Its KeyInfo is
 * read through public Keystore APIs by alias; nothing of the plugin is
 * reflected into. The plugin's RSA key generation never requests StrongBox,
 * so "strongbox" is not reachable for this key today.
 *
 * A legacy alias "<package>.FlutterSecureStoragePluginKey" (pre-OAEP RSA, or
 * the plugin's AES cipher) is also checked; if both exist the weaker level is
 * reported. A missing current key, any exception, or an unrecognised level
 * constant is "unknown". The alias is fixed by package name and never leaves
 * this class; nothing secret crosses the channel.
 */
class KeyHardwareProbe(private val context: Context) {

    fun securityLevel(): String = try {
        probe()
    } catch (e: Exception) {
        UNKNOWN
    }

    private fun probe(): String {
        val store = KeyStore.getInstance(PROVIDER).apply { load(null) }
        val base = context.packageName + ".FlutterSecureStoragePluginKey"
        val current = store.getKey(base + "OAEP", null) ?: return UNKNOWN
        val levels = mutableListOf(levelOf(current))
        store.getKey(base, null)?.let { levels.add(levelOf(it)) }
        return levels.minByOrNull { RANK.indexOf(it) } ?: UNKNOWN
    }

    private fun levelOf(key: Key): String {
        val info: KeyInfo = when (key) {
            is PrivateKey -> KeyFactory.getInstance(key.algorithm, PROVIDER)
                .getKeySpec(key, KeyInfo::class.java)
            is SecretKey -> SecretKeyFactory.getInstance(key.algorithm, PROVIDER)
                .getKeySpec(key, KeyInfo::class.java) as KeyInfo
            else -> return UNKNOWN
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return when (info.securityLevel) {
                KeyProperties.SECURITY_LEVEL_STRONGBOX -> "strongbox"
                KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT -> "trusted_environment"
                KeyProperties.SECURITY_LEVEL_UNKNOWN_SECURE -> UNSPECIFIED
                KeyProperties.SECURITY_LEVEL_SOFTWARE -> "software"
                else -> UNKNOWN
            }
        }
        // Below API 31 KeyInfo cannot tell StrongBox from TEE: report
        // "secure hardware, tier unspecified" rather than guess a tier.
        return if (info.isInsideSecureHardware) UNSPECIFIED else "software"
    }

    companion object {
        const val CHANNEL = "school.brightpath/key_hardware"
        const val METHOD = "securityLevel"
        private const val PROVIDER = "AndroidKeyStore"
        private const val UNKNOWN = "unknown"
        private const val UNSPECIFIED = "secure_hardware_unspecified"

        /** Weakest first; the probe reports the weakest key it finds. */
        private val RANK = listOf(
            UNKNOWN, "software", UNSPECIFIED, "trusted_environment", "strongbox",
        )
    }
}
