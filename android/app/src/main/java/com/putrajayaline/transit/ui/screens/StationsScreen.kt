package com.putrajayaline.transit.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.putrajayaline.transit.domain.FareType
import com.putrajayaline.transit.domain.PutrajayaStations
import com.putrajayaline.transit.domain.Station
import com.putrajayaline.transit.domain.TransitRules
import com.putrajayaline.transit.ui.theme.PyGold

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StationsScreen(
    homeStationCode: String,
    onBuyFromStation: (String, String) -> Unit,
    onSetHome: (String) -> Unit
) {
    var query by remember { mutableStateOf("") }
    var selected by remember { mutableStateOf<Station?>(null) }
    val results = remember(query) { PutrajayaStations.search(query) }

    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Spacer(Modifier.height(12.dp))
        Text("Stations", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text(
            "MRT Putrajaya Line · 36 stations (PY01 to PY41)",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
            placeholder = { Text("Search by name or code (e.g. PY21)") },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(12.dp))

        if (results.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("No station found", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(6.dp))
                    OutlinedButton(onClick = { query = "" }) {
                        Text("Show all 36 stations")
                    }
                }
            }
        } else {
            LazyColumn(modifier = Modifier.fillMaxSize()) {
                items(results, key = { it.code }) { station ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { selected = station }
                            .padding(vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(12.dp)
                                .clip(CircleShape)
                                .background(PyGold)
                        )
                        Spacer(Modifier.width(12.dp))
                        Text(
                            station.code,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.width(52.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(station.name, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
                            Text(
                                "${station.zone} · ${if (station.isUnderground) "Underground" else "Elevated"}${if (station.code == homeStationCode) " · Home" else ""}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    HorizontalDivider()
                }
            }
        }
    }

    selected?.let { station ->
        val fare = remember(station.code, homeStationCode) {
            if (station.code != homeStationCode) {
                TransitRules.calculateFare(homeStationCode, station.code, FareType.CARD)
            } else null
        }
        ModalBottomSheet(onDismissRequest = { selected = null }) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("${station.code} · Stop ${station.index + 1} of 36", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelLarge)
                Text(station.name, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text("${station.zone} · ${if (station.isUnderground) "Underground" else "Elevated"} · Park & Ride: ${if (station.hasParkAndRide) "Available" else "Not available"}")
                Text(station.areaHint, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

                if (fare != null) {
                    HorizontalDivider()
                    Text("Fare from $homeStationCode (${fare.stops} stops)", style = MaterialTheme.typography.labelMedium)
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Card: ${TransitRules.formatSen(fare.cardFareSen)}", fontWeight = FontWeight.SemiBold)
                        Text("Cash: ${TransitRules.formatSen(fare.cashFareSen)}")
                        Text("Conc: ${TransitRules.formatSen(fare.concessionFareSen)}")
                    }
                }

                Spacer(Modifier.height(6.dp))
                Button(
                    onClick = {
                        val origin = if (homeStationCode == station.code) {
                            if (station.code == "PY01") "PY21" else "PY01"
                        } else homeStationCode
                        selected = null
                        onBuyFromStation(origin, station.code)
                    },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Buy ticket to ${station.code}")
                }
                OutlinedButton(
                    onClick = {
                        onSetHome(station.code)
                        selected = null
                    },
                    enabled = station.code != homeStationCode,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(if (station.code == homeStationCode) "Current home station" else "Set as home station")
                }
                Spacer(Modifier.height(16.dp))
            }
        }
    }
}
