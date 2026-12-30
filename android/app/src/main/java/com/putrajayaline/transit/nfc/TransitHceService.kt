package com.putrajayaline.transit.nfc

import android.content.Context
import android.nfc.cardemulation.HostApduService
import android.os.Bundle
import com.putrajayaline.transit.domain.TransitRules

/**
 * Host Card Emulation service for AID F0010203040506.
 * Responds to ISO-DEP SELECT APDU with the active card UID + status word 9000.
 */
class TransitHceService : HostApduService() {
    override fun processCommandApdu(commandApdu: ByteArray?, extras: Bundle?): ByteArray {
        if (commandApdu == null || commandApdu.isEmpty()) {
            return "6F00".hexToBytes()
        }
        val prefs = getSharedPreferences("pyline_prefs", Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean("hce_enabled", true)
        val activeUid = prefs.getString("active_card_uid", "A47F22C1") ?: "A47F22C1"
        val apduHex = commandApdu.joinToString("") { "%02X".format(it) }
        val (_, responseHex, _) = TransitRules.handleIsoDepCommand(apduHex, activeUid, enabled)
        return responseHex.hexToBytes()
    }

    override fun onDeactivated(reason: Int) {
        // No transient state to clear between taps.
    }

    private fun String.hexToBytes(): ByteArray =
        ByteArray(length / 2) { i -> substring(i * 2, i * 2 + 2).toInt(16).toByte() }
}
