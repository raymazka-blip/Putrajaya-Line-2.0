package com.putrajayaline.transit.ui.screens.staff

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.putrajayaline.transit.domain.GateDecision
import com.putrajayaline.transit.domain.GateDirection
import com.putrajayaline.transit.domain.GateMethod
import com.putrajayaline.transit.domain.TransitRules
import com.putrajayaline.transit.ui.TransitUiState
import com.putrajayaline.transit.ui.components.SafeQrCameraScanner
import com.putrajayaline.transit.ui.screens.StationDropdown
import com.putrajayaline.transit.ui.theme.PyGreen
import com.putrajayaline.transit.ui.theme.PyRed

@Composable
fun GateScreen(
    state: TransitUiState,
    onToggleOffline: (Boolean) -> Unit,
    onTap: (String, GateDirection, GateMethod, String?, String?, Boolean, (GateDecision) -> Unit) -> Unit
) {
    var stationCode by remember { mutableStateOf("PY01") }
    var direction by remember { mutableStateOf(GateDirection.ENTRY) }
    var method by remember { mutableStateOf(GateMethod.PHONE_CARD) }
    var customUid by remember { mutableStateOf("") }
    var tamperQr by remember { mutableStateOf(false) }
    var showScanner by remember { mutableStateOf(false) }
    var apduTrace by remember { mutableStateOf<String?>(null) }
    var lastDecision by remember { mutableStateOf<GateDecision?>(null) }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(if (state.settings.offlineGateMode) "Offline gate mode" else "Online gate mode", fontWeight = FontWeight.Medium)
            Switch(checked = state.settings.offlineGateMode, onCheckedChange = onToggleOffline)
        }

        StationDropdown("Gate station", stationCode) { stationCode = it }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GateDirection.entries.forEach { d ->
                FilterChip(selected = direction == d, onClick = { direction = d }, label = { Text(d.label) })
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            GateMethod.entries.forEach { m ->
                FilterChip(
                    selected = method == m,
                    onClick = { method = m; showScanner = false },
                    label = { Text(m.label.substringBefore(" ")) }
                )
            }
        }

        if (method == GateMethod.PHONE_CARD || method == GateMethod.NFC_TAG) {
            OutlinedTextField(
                value = customUid,
                onValueChange = { customUid = it.uppercase() },
                label = { Text("Card UID (blank uses ${state.activeCard?.uid ?: "active"})") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
        }

        if (method == GateMethod.QR_TICKET) {
            OutlinedButton(onClick = { showScanner = !showScanner }) {
                Text(if (showScanner) "Hide QR camera" else "Open ML Kit QR camera")
            }
            if (showScanner) {
                SafeQrCameraScanner(onQrDetected = { raw ->
                    val ticketId = raw.split("|").getOrNull(1)
                    showScanner = false
                    onTap(stationCode, direction, GateMethod.QR_TICKET, null, ticketId, tamperQr) { lastDecision = it }
                })
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Checkbox(checked = tamperQr, onCheckedChange = { tamperQr = it })
                Text("Simulate altered QR payload (fails ECDSA)", style = MaterialTheme.typography.bodySmall)
            }
        }

        Button(
            onClick = {
                val uid = customUid.ifBlank { state.activeCard?.uid }
                if (method == GateMethod.PHONE_CARD) {
                    val apdu = TransitRules.buildIsoDepSelectApdu()
                    val (ok, rx, msg) = TransitRules.handleIsoDepCommand(apdu, uid.orEmpty(), state.settings.hceEnabled)
                    apduTrace = "TX $apdu → RX $rx · $msg"
                    if (!ok) {
                        lastDecision = GateDecision(false, msg, 0, null)
                        return@Button
                    }
                } else {
                    apduTrace = null
                }
                val ticketId = state.tickets.firstOrNull()?.id
                onTap(stationCode, direction, method, uid, ticketId, tamperQr) { lastDecision = it }
            },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Present at $stationCode ${direction.label} Gate")
        }

        val bg = when (lastDecision?.isOpen) {
            true -> PyGreen
            false -> PyRed
            null -> MaterialTheme.colorScheme.surfaceVariant
        }
        val fg = if (lastDecision != null) Color.White else MaterialTheme.colorScheme.onSurfaceVariant

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(210.dp)
                .background(bg, RoundedCornerShape(24.dp))
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = when (lastDecision?.isOpen) {
                        true -> "OPEN"
                        false -> "CLOSED"
                        null -> "READY"
                    },
                    style = MaterialTheme.typography.displayMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = fg
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = lastDecision?.reason ?: "$stationCode · ${direction.label}",
                    color = fg,
                    textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.bodyMedium
                )
                lastDecision?.let { d ->
                    if (d.fareSen > 0 || d.balanceAfterSen != null) {
                        Spacer(Modifier.height(6.dp))
                        Text(
                            buildString {
                                if (d.fareSen > 0) append("Fare ${TransitRules.formatSen(d.fareSen)}  ")
                                d.balanceAfterSen?.let { append("Bal ${TransitRules.formatSen(it)}") }
                            },
                            color = fg,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                }
            }
        }

        apduTrace?.let {
            Text(it, fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.labelSmall)
        }
    }
}
