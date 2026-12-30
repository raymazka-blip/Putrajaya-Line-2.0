package com.putrajayaline.transit.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.putrajayaline.transit.domain.PutrajayaStations
import com.putrajayaline.transit.domain.TransitRules
import com.putrajayaline.transit.ui.PassengerTab
import com.putrajayaline.transit.ui.TransitUiState
import com.putrajayaline.transit.ui.theme.PyGold
import com.putrajayaline.transit.ui.theme.PySlate900
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun HomeScreen(
    state: TransitUiState,
    onNavigate: (PassengerTab) -> Unit,
    onQuickTopUp: (Int) -> Unit
) {
    var showTopUp by remember { mutableStateOf(false) }
    val card = state.activeCard
    val homeStation = PutrajayaStations.byCode(state.userProfile.homeStationCode)
    val dateFmt = remember { SimpleDateFormat("d MMM, HH:mm", Locale.US) }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item { Spacer(Modifier.height(8.dp)) }

        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(PySlate900, RoundedCornerShape(24.dp))
                    .padding(20.dp)
            ) {
                Text(
                    "Putrajaya Line · 36 stations",
                    style = MaterialTheme.typography.labelMedium,
                    color = PyGold
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    "Good day, ${state.userProfile.fullName.substringBefore(" ")}",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
                Text(
                    "Home: ${homeStation?.code ?: "PY21"} ${homeStation?.name ?: ""}",
                    style = MaterialTheme.typography.bodySmall,
                    color = Color(0xFFCBD5E1)
                )
                Spacer(Modifier.height(16.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Button(
                        onClick = { onNavigate(PassengerTab.TICKETS) },
                        colors = ButtonDefaults.buttonColors(containerColor = PyGold, contentColor = PySlate900),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Buy Ticket", fontWeight = FontWeight.SemiBold)
                    }
                    OutlinedButton(
                        onClick = { onNavigate(PassengerTab.STATIONS) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Stations", color = Color.White)
                    }
                }
            }
        }

        item {
            Card(
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(card?.label ?: "Transit Card", style = MaterialTheme.typography.labelLarge)
                        Text(card?.uid ?: "", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = TransitRules.formatSen(card?.balanceSen ?: 0),
                        style = MaterialTheme.typography.displaySmall,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = when {
                            card?.isBlocked == true -> "Card is currently blocked."
                            card?.isActiveJourney == true -> "In transit from ${card.entryStationCode}"
                            (card?.balanceSen ?: 0) < TransitRules.MIN_ENTRY_BALANCE_SEN -> "Minimum RM 5.00 required to enter."
                            else -> "Ready to tap at any Putrajaya Line gate."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(Modifier.height(16.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { showTopUp = !showTopUp },
                            enabled = card != null,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Quick Top Up")
                        }
                        OutlinedButton(
                            onClick = { onNavigate(PassengerTab.CARD) },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Manage Card")
                        }
                    }

                    if (showTopUp && card != null) {
                        Spacer(Modifier.height(12.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(1000, 2000, 5000).forEach { sen ->
                                OutlinedButton(
                                    onClick = {
                                        onQuickTopUp(sen)
                                        showTopUp = false
                                    },
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("+${sen / 100}")
                                }
                            }
                        }
                    }
                }
            }
        }

        item {
            Text("Recent trips", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        }

        if (state.trips.isEmpty()) {
            item {
                Text(
                    "No trips yet. Buy a QR ticket or tap your card to start travelling.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        } else {
            items(state.trips.take(5), key = { it.id }) { trip ->
                val origin = PutrajayaStations.byCode(trip.originCode)?.name ?: trip.originCode
                val dest = PutrajayaStations.byCode(trip.destinationCode)?.name ?: trip.destinationCode
                Row(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("$origin → $dest", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
                        Text(
                            "${trip.originCode}–${trip.destinationCode} · ${trip.method.label} · ${dateFmt.format(Date(trip.completedAtMs))}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(TransitRules.formatSen(trip.fareSen), fontWeight = FontWeight.SemiBold)
                }
                HorizontalDivider()
            }
        }

        item { Spacer(Modifier.height(16.dp)) }
    }
}
