package com.putrajayaline.transit.ui.screens.staff

import android.app.Activity
import android.content.pm.ActivityInfo
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.putrajayaline.transit.domain.ChangeItem
import com.putrajayaline.transit.domain.FareType
import com.putrajayaline.transit.domain.PutrajayaStations
import com.putrajayaline.transit.domain.QrTicket
import com.putrajayaline.transit.domain.TransitRules
import com.putrajayaline.transit.ui.components.QrCodeImage
import com.putrajayaline.transit.ui.screens.StationDropdown
import kotlinx.coroutines.delay

/**
 * Landscape ticket kiosk: destination selection, simulated coins and notes,
 * 30-second inactivity auto-refund, exact change breakdown, and QR ticket issue.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun KioskScreen(
    defaultOrigin: String,
    onIssue: (String, String, FareType, (QrTicket) -> Unit) -> Unit
) {
    val context = LocalContext.current
    DisposableEffect(Unit) {
        val activity = context as? Activity
        val original = activity?.requestedOrientation ?: ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
        onDispose {
            activity?.requestedOrientation = original
        }
    }

    var origin by remember { mutableStateOf(defaultOrigin) }
    var destination by remember { mutableStateOf(if (defaultOrigin == "PY41") "PY21" else "PY41") }
    var fareType by remember { mutableStateOf(FareType.CASH) }
    var insertedSen by remember { mutableIntStateOf(0) }
    var secondsLeft by remember { mutableIntStateOf(TransitRules.KIOSK_TIMEOUT_SECONDS) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var issuedTicket by remember { mutableStateOf<QrTicket?>(null) }
    var changeBreakdown by remember { mutableStateOf<List<ChangeItem>>(emptyList()) }
    var totalChangeSen by remember { mutableIntStateOf(0) }

    val (allowed, _) = remember(origin, destination) { TransitRules.canPurchaseTicket(origin, destination) }
    val fare = remember(origin, destination, fareType) { TransitRules.calculateFare(origin, destination, fareType) }
    val requiredSen = if (allowed && fare != null) fare.selectedFareSen else 0

    // 30s inactivity auto-refund countdown whenever cash is inserted
    LaunchedEffect(insertedSen, issuedTicket) {
        if (insertedSen > 0 && issuedTicket == null) {
            secondsLeft = TransitRules.KIOSK_TIMEOUT_SECONDS
            while (secondsLeft > 0) {
                delay(1000L)
                secondsLeft -= 1
            }
            statusMessage = "Timed out after 30 s inactivity: refunded ${TransitRules.formatSen(insertedSen)}."
            insertedSen = 0
            secondsLeft = TransitRules.KIOSK_TIMEOUT_SECONDS
        }
    }

    Row(modifier = Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        // Left: Origin / Destination & Fare
        Column(
            modifier = Modifier.weight(1.2f).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            StationDropdown("Origin", origin) { origin = it; issuedTicket = null }
            StationDropdown("Destination", destination) { destination = it; issuedTicket = null }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(FareType.CASH, FareType.CONCESSION).forEach { ft ->
                    FilterChip(
                        selected = fareType == ft,
                        onClick = { fareType = ft },
                        label = { Text(ft.label) }
                    )
                }
            }

            if (statusMessage != null) {
                Text(statusMessage!!, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.bodySmall)
            }

            Text(
                "Destination fares from $origin",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                PutrajayaStations.all.filter { it.code != origin }.take(12).forEach { s ->
                    FilterChip(
                        selected = s.code == destination,
                        onClick = {
                            destination = s.code
                            issuedTicket = null
                            secondsLeft = TransitRules.KIOSK_TIMEOUT_SECONDS
                        },
                        label = { Text(s.code) }
                    )
                }
            }
        }

        // Right: Coins, Notes, Change, Issued Ticket
        Card(modifier = Modifier.weight(1f), shape = RoundedCornerShape(20.dp)) {
            Column(
                modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                if (issuedTicket != null) {
                    val t = issuedTicket!!
                    Text("Ticket issued · ${t.id}", fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.labelMedium)
                    QrCodeImage(
                        content = "${TransitRules.serializeQrPayload(t.payload)}|SIG:${t.signatureHex.take(48)}",
                        size = 132.dp
                    )
                    if (totalChangeSen > 0) {
                        Text("Change: ${TransitRules.formatSen(totalChangeSen)}", fontWeight = FontWeight.Bold)
                        Text(
                            changeBreakdown.joinToString(" · ") { "${it.count}× ${it.label}" },
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                    Button(onClick = { issuedTicket = null; statusMessage = null }) {
                        Text("New Ticket")
                    }
                } else {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Fare: ${TransitRules.formatSen(requiredSen)}", fontWeight = FontWeight.Bold)
                        Text("Timer: ${secondsLeft}s", fontFamily = FontFamily.Monospace)
                    }
                    Text(
                        "Inserted: ${TransitRules.formatSen(insertedSen)}",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )

                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        TransitRules.MYR_DENOMINATIONS.forEach { d ->
                            OutlinedButton(onClick = {
                                statusMessage = null
                                insertedSen += d.sen
                                secondsLeft = TransitRules.KIOSK_TIMEOUT_SECONDS
                            }) {
                                Text(d.label)
                            }
                        }
                    }

                    Spacer(Modifier.height(4.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            modifier = Modifier.weight(1f),
                            onClick = {
                                val refunded = insertedSen
                                insertedSen = 0
                                statusMessage = if (refunded > 0) "Refunded ${TransitRules.formatSen(refunded)}." else "Cancelled."
                            }
                        ) { Text("Cancel") }
                        Button(
                            modifier = Modifier.weight(1f),
                            enabled = allowed && requiredSen > 0 && insertedSen >= requiredSen,
                            onClick = {
                                val (chg, items) = TransitRules.calculateKioskChange(insertedSen, requiredSen)
                                totalChangeSen = chg
                                changeBreakdown = items
                                onIssue(origin, destination, fareType) { t ->
                                    issuedTicket = t
                                    insertedSen = 0
                                }
                            }
                        ) { Text("Issue Ticket") }
                    }
                }
            }
        }
    }
}
