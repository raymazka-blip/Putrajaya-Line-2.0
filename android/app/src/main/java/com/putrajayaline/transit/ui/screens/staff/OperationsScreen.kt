package com.putrajayaline.transit.ui.screens.staff

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.putrajayaline.transit.domain.TransitRules
import com.putrajayaline.transit.ui.TransitUiState
import com.putrajayaline.transit.ui.theme.PyGold

@Composable
fun OperationsScreen(state: TransitUiState) {
    var showSample by remember { mutableStateOf(true) }
    var stationFilter by remember { mutableStateOf("ALL") }

    val sampleRows = remember(state.sampleOperations, stationFilter) {
        state.sampleOperations.filter { stationFilter == "ALL" || it.stationCode == stationFilter }
    }
    val liveRows = remember(state.gateRecords, stationFilter) {
        state.gateRecords.filter { stationFilter == "ALL" || it.stationCode == stationFilter }
    }

    val entries = if (showSample) sampleRows.sumOf { it.entries } else liveRows.count { it.outcome == "open" && it.direction.name == "ENTRY" }
    val exits = if (showSample) sampleRows.sumOf { it.exits } else liveRows.count { it.outcome == "open" && it.direction.name == "EXIT" }
    val revenueSen = if (showSample) sampleRows.sumOf { it.revenueSen } else liveRows.filter { it.outcome == "open" }.sumOf { it.fareSen }
    val faults = if (showSample) sampleRows.sumOf { it.faults } else liveRows.count { it.outcome == "closed" }

    val dailyRevenue = remember(sampleRows, liveRows, showSample) {
        if (showSample) {
            sampleRows.groupBy { it.dateKey }.toSortedMap().mapValues { e -> e.value.sumOf { it.revenueSen } }
        } else {
            emptyMap()
        }
    }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = showSample, onClick = { showSample = true }, label = { Text("7-day sample") })
            FilterChip(selected = !showSample, onClick = { showSample = false }, label = { Text("Live (${state.gateRecords.size})") })
            FilterChip(
                selected = stationFilter != "ALL",
                onClick = { stationFilter = if (stationFilter == "ALL") "PY21" else "ALL" },
                label = { Text(if (stationFilter == "ALL") "All stations" else stationFilter) }
            )
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            KpiCard("Entries", entries.toString(), Modifier.weight(1f))
            KpiCard("Exits", exits.toString(), Modifier.weight(1f))
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            KpiCard("Revenue", TransitRules.formatSen(revenueSen), Modifier.weight(1f))
            KpiCard("Faults", faults.toString(), Modifier.weight(1f))
        }

        if (dailyRevenue.isNotEmpty()) {
            Card(shape = RoundedCornerShape(18.dp)) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("7-day revenue trend", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(12.dp))
                    val values = dailyRevenue.values.toList()
                    val maxVal = (values.maxOrNull() ?: 1).coerceAtLeast(1)
                    Canvas(modifier = Modifier.fillMaxWidth().height(120.dp)) {
                        val barWidth = size.width / (values.size * 1.6f)
                        val gap = barWidth * 0.6f
                        values.forEachIndexed { idx, value ->
                            val h = (value.toFloat() / maxVal.toFloat()) * size.height
                            drawRoundRect(
                                color = PyGold,
                                topLeft = Offset(idx * (barWidth + gap), size.height - h),
                                size = Size(barWidth, h),
                                cornerRadius = CornerRadius(10f, 10f)
                            )
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        dailyRevenue.keys.forEach { d ->
                            Text(d.takeLast(5), fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
        }

        Card(shape = RoundedCornerShape(18.dp)) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Recent faults", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                if (showSample) {
                    sampleRows.filter { it.faults > 0 }.take(8).forEach { r ->
                        Text("${r.stationCode} · ${r.dateKey}: ${r.faultDetail}", style = MaterialTheme.typography.bodySmall)
                        HorizontalDivider()
                    }
                } else {
                    val closed = liveRows.filter { it.outcome == "closed" }
                    if (closed.isEmpty()) {
                        Text("No live faults recorded.", style = MaterialTheme.typography.bodySmall)
                    } else {
                        closed.take(8).forEach { g ->
                            Text("${g.stationCode}: ${g.reason}", style = MaterialTheme.typography.bodySmall)
                            HorizontalDivider()
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun KpiCard(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier = modifier, shape = RoundedCornerShape(16.dp)) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(4.dp))
            Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        }
    }
}
