package com.putrajayaline.transit.data

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import com.putrajayaline.transit.domain.GateRecord
import com.putrajayaline.transit.domain.QrTicketPayload
import com.putrajayaline.transit.domain.TransitRules
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.Signature
import javax.crypto.KeyGenerator
import javax.crypto.Mac
import javax.crypto.SecretKey

/**
 * Uses Android Keystore for ECDSA P-256 QR ticket signing
 * and HMAC-SHA256 gate record integrity protection.
 */
object CryptoManager {
    private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
    private const val ECDSA_ALIAS = "pyline_qr_ecdsa_v1"
    private const val HMAC_ALIAS = "pyline_gate_hmac_v1"

    private fun keyStore(): KeyStore = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }

    private fun ensureEcdsaKeyPair(): KeyStore.PrivateKeyEntry {
        val ks = keyStore()
        if (!ks.containsAlias(ECDSA_ALIAS)) {
            val kpg = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, KEYSTORE_PROVIDER)
            val spec = KeyGenParameterSpec.Builder(
                ECDSA_ALIAS,
                KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY
            )
                .setDigests(KeyProperties.DIGEST_SHA256)
                .build()
            kpg.initialize(spec)
            kpg.generateKeyPair()
        }
        return ks.getEntry(ECDSA_ALIAS, null) as KeyStore.PrivateKeyEntry
    }

    private fun ensureHmacKey(): SecretKey {
        val ks = keyStore()
        if (!ks.containsAlias(HMAC_ALIAS)) {
            val kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, KEYSTORE_PROVIDER)
            val spec = KeyGenParameterSpec.Builder(
                HMAC_ALIAS,
                KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY
            ).build()
            kg.init(spec)
            kg.generateKey()
        }
        return (ks.getEntry(HMAC_ALIAS, null) as KeyStore.SecretKeyEntry).secretKey
    }

    fun signQrPayload(payload: QrTicketPayload): String {
        val entry = ensureEcdsaKeyPair()
        val sig = Signature.getInstance("SHA256withECDSA").apply {
            initSign(entry.privateKey)
            update(TransitRules.serializeQrPayload(payload).toByteArray(Charsets.UTF_8))
        }
        return sig.sign().toHex()
    }

    fun verifyQrPayload(payload: QrTicketPayload, signatureHex: String): Boolean {
        return try {
            val entry = ensureEcdsaKeyPair()
            val sig = Signature.getInstance("SHA256withECDSA").apply {
                initVerify(entry.certificate)
                update(TransitRules.serializeQrPayload(payload).toByteArray(Charsets.UTF_8))
            }
            sig.verify(signatureHex.hexToBytes())
        } catch (_: Exception) {
            false
        }
    }

    fun canonicalGateRecord(
        uuid: String,
        stationCode: String,
        direction: String,
        method: String,
        credentialRef: String,
        outcome: String,
        reason: String,
        fareSen: Int,
        balanceAfterSen: Int?,
        isOffline: Boolean,
        createdAtMs: Long
    ): String {
        return listOf(
            "PYLINE-GATE-V1",
            uuid,
            stationCode,
            direction,
            method,
            credentialRef,
            outcome,
            reason,
            fareSen.toString(),
            balanceAfterSen?.toString() ?: "null",
            if (isOffline) "1" else "0",
            createdAtMs.toString()
        ).joinToString("|")
    }

    fun computeGateHmac(canonical: String): String {
        val mac = Mac.getInstance("HmacSHA256").apply {
            init(ensureHmacKey())
        }
        return mac.doFinal(canonical.toByteArray(Charsets.UTF_8)).toHex()
    }

    fun verifyGateHmac(record: GateRecord): Boolean {
        return try {
            val canonical = canonicalGateRecord(
                uuid = record.uuid,
                stationCode = record.stationCode,
                direction = record.direction.name.lowercase(),
                method = record.method.name.lowercase(),
                credentialRef = record.credentialRef,
                outcome = record.outcome,
                reason = record.reason,
                fareSen = record.fareSen,
                balanceAfterSen = record.balanceAfterSen,
                isOffline = record.isOffline,
                createdAtMs = record.createdAtMs
            )
            MessageDigest.isEqual(
                computeGateHmac(canonical).toByteArray(Charsets.UTF_8),
                record.hmacHex.toByteArray(Charsets.UTF_8)
            )
        } catch (_: Exception) {
            false
        }
    }

    fun hashPin(pin: String): String {
        val md = MessageDigest.getInstance("SHA-256")
        val bytes = md.digest("pyline-staff-pin-v1::$pin".toByteArray(Charsets.UTF_8))
        return bytes.toHex()
    }

    private fun ByteArray.toHex(): String = joinToString("") { "%02x".format(it) }

    private fun String.hexToBytes(): ByteArray {
        val clean = trim()
        require(clean.length % 2 == 0) { "Invalid hex length" }
        return ByteArray(clean.length / 2) { i ->
            clean.substring(i * 2, i * 2 + 2).toInt(16).toByte()
        }
    }
}
