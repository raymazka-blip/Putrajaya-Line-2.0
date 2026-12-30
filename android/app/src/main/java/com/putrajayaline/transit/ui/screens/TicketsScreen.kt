package com.putrajayaline.transit.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.putrajayaline.transit.domain.FareType
import com.putrajayaline.transit.domain.PutrajayaStations
import com.putrajayaline.transit.domain.QrTicket
import com.putrajayaline.transit.domain.TicketStatus
import com.putrajayaline.transit.domain.TransitRules
import com.putrajayaline.transit.ui.TransitUiState
import com.putrajayaline.transit.ui.components.QrCodeImage

@Composable
fun TicketsScreen(
    state: TransitUiState,
    initialOrigin: String,
    initialDestination: String,
    onBuyTicket: (String, String, FareType, (QrTicket) -> Unit) -> Unit
) {
    var originCode by remember(initialOrigin) { mutableStateOf(initialOrigin) }
    var destCode by remember(initialDestination) { mutableStateOf(initialDestination) }
    var fareType by remember { mutableStateOf(state.userProfile.defaultFareType) }
    var dialogTicket by remember { mutableStateOf<QrTicket?>(null) }

    val (allowed, reason) = remember(originCode, destCode) { TransitRules.canPurchaseTicket(originCode, destCode) }
    val fare = remember(originCode, destCode, fareType) { TransitRules.calculateFare(originCode, destCode, fareType) }
    val now = System.currentTimeMillis()

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item { Spacer(Modifier.height(8.dp)) }
        item {
            Text("Tickets", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text(
                "Signed QR tickets valid for 2 hours from purchase.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        item {
            Card(shape = RoundedCornerShape(20.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    StationDropdown("Origin station", originCode) { originCode = it }
                    StationDropdown("Destination station", destCode) { destCode = it }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FareType.entries.forEach { ft ->
                            FilterChip(
                                selected = fareType == ft,
                                onClick = { fareType = ft },
                                label = { Text(ft.label) }
                            )
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Total fare", style = MaterialTheme.typography.titleMedium)
                        Text(
                            if (allowed && fare != null) TransitRules.formatSen(fare.selectedFareSen) else "—",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    if (!allowed && reason != null) {
                        Text(reason, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                    }

                    Button(
                        enabled = allowed && state.activeCard != null,
                        onClick = { onBuyTicket(originCode, destCode, fareType) { dialogTicket = it } },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            if (allowed && fare != null) "Buy Ticket · ${TransitRules.formatSen(fare.selectedFareSen)}"
                            else "Choose two different stations"
                        )
                    }
                }
            }
        }

        item {
            Text("Your QR tickets (${state.tickets.size})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        }

        if (state.tickets.isEmpty()) {
            item {
                Text(
                    "No tickets yet.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        } else {
            items(state.tickets, key = { it.id }) { ticket ->
                val status = TransitRules.displayTicketStatus(ticket, now)
                Card(
                    modifier = Modifier.fillMaxWidth().clickable { dialogTicket = ticket },
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                "${status.label} · ${ticket.payload.fareType.label}",
                                style = MaterialTheme.typography.labelMedium,
                                color = when (status) {
                                    TicketStatus.ACTIVE -> MaterialTheme.colorScheme.primary
                                    TicketStatus.EXPIRED -> MaterialTheme.colorScheme.error
                                    else -> MaterialTheme.colorScheme.onSurfaceVariant
                                }
                            )
                            Text(
                                "${ticket.payload.originCode} → ${ticket.payload.destinationCode}",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(ticket.id, fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.bodySmall)
                        }
                        Text(TransitRules.formatSen(ticket.payload.fareSen), fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
        item { Spacer(Modifier.height(16.dp)) }
    }

    dialogTicket?.let { t ->
        val status = TransitRules.displayTicketStatus(t, System.currentTimeMillis())
        val qrContent = "${TransitRules.serializeQrPayload(t.payload)}|SIG:${t.signatureHex.take(48)}"
        AlertDialog(
            onDismissRequest = { dialogTicket = null },
            title = { Text("${t.payload.originCode} → ${t.payload.destinationCode} (${status.label})") },
            text = {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                    QrCodeImage(content = qrContent)
                    Spacer(Modifier.height(10.dp))
                    Text(t.id, fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.bodySmall)
                    Text("Fare: ${TransitRules.formatSen(t.payload.fareSen)}")
                    Text(
                        "ECDSA ${t.signatureHex.take(12)}…",
                        fontFamily = FontFamily.Monospace,
                        style = MaterialTheme.typography.labelSmall
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = { dialogTicket = null }) { Text("Done") }
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StationDropdown(label: String, selectedCode: String, onSelect: (String) -> Unit) {
    var expanded by remember { mutableStateOf(false) }
    val selected = PutrajayaStations.byCode(selectedCode)

    ExposedDropdownMenuBox(expanded = expanded, onExpandedChange = { expanded = !expanded }) {
        OutlinedTextField(
            value = selected?.let { "${it.code} — ${it.name}" } ?: selectedCode,
            onValueChange = {},
            readOnly = true,
            label = { Text(label) },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded) },
            modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable)
        )
        ExposedDropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            PutrajayaStations.all.forEach { station ->
                DropdownMenuItem(
                    text = { Text("${station.code} — ${station.name}") },
                    onClick = {
                        onSelect(station.code)
                        expanded = false
                    }
                )
            }
        }
    }
}
