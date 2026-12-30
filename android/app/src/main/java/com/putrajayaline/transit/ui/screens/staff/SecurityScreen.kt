package com.putrajayaline.transit.ui.screens.staff

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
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
import com.putrajayaline.transit.data.CryptoManager
import com.putrajayaline.transit.ui.TransitUiState
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun SecurityScreen(
    state: TransitUiState,
    onSyncNow: () -> Unit,
    onToggleBlock: (String, Boolean) -> Unit
) {
    val queued = state.gateRecords.count { !it.synced }
    var integrityStatus by remember { mutableStateOf<Map<String, Boolean>>(emptyMap()) }
    val timeFmt = remember { SimpleDateFormat("HH:mm:ss", Locale.US) }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Card(modifier = Modifier.weight(1f), shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Sync queue", style = MaterialTheme.typography.labelMedium)
                    Text(if (queued == 0) "All synced" else "$queued queued", fontWeight = FontWeight.Bold)
                    Button(enabled = queued > 0, onClick = onSyncNow) { Text("Sync now") }
                }
            }
            Card(modifier = Modifier.weight(1f), shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("HMAC integrity", style = MaterialTheme.typography.labelMedium)
                    val invalid = integrityStatus.values.count { !it }
                    Text(
                        when {
                            integrityStatus.isEmpty() -> "${state.gateRecords.size} signed"
                            invalid == 0 -> "All valid"
                            else -> "$invalid altered"
                        },
                        fontWeight = FontWeight.Bold
                    )
                    OutlinedButton(
                        enabled = state.gateRecords.isNotEmpty(),
                        onClick = {
                            integrityStatus = state.gateRecords.associate { it.uuid to CryptoManager.verifyGateHmac(it) }
                        }
                    ) { Text("Verify") }
                }
            }
        }

        Card(shape = RoundedCornerShape(18.dp)) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Blocked cards", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                state.cards.forEach { card ->
                    val blocked = card.isBlocked || state.blockedUids.contains(card.uid)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(card.label, fontWeight = FontWeight.Medium)
                            Text("${card.uid} · ${if (blocked) "Blocked" else "Active"}", fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.bodySmall)
                        }
                        OutlinedButton(onClick = { onToggleBlock(card.uid, !blocked) }) {
                            Text(if (blocked) "Unblock" else "Block")
                        }
                    }
                    HorizontalDivider()
                }
            }
        }

        Card(shape = RoundedCornerShape(18.dp)) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Audit log (${state.gateRecords.size})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                if (state.gateRecords.isEmpty()) {
                    Text("No gate events yet.", style = MaterialTheme.typography.bodySmall)
                } else {
                    state.gateRecords.forEach { rec ->
                        val verified = integrityStatus[rec.uuid]
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(
                                    "${timeFmt.format(Date(rec.createdAtMs))} · ${rec.stationCode} ${rec.direction.label}",
                                    fontFamily = FontFamily.Monospace,
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Text(
                                    "${rec.outcome.uppercase()} · ${if (rec.synced) "Synced" else "Queued"}${if (verified == true) " · Valid" else if (verified == false) " · Altered" else ""}",
                                    style = MaterialTheme.typography.labelSmall
                                )
                            }
                            Text(rec.reason, style = MaterialTheme.typography.bodySmall)
                        }
                        HorizontalDivider()
                    }
                }
            }
        }
    }
}
