package com.putrajayaline.transit.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.unit.dp
import com.putrajayaline.transit.domain.TransitRules
import com.putrajayaline.transit.ui.TransitUiState
import com.putrajayaline.transit.ui.theme.PyGold
import com.putrajayaline.transit.ui.theme.PySlate900

@Composable
fun CardScreen(
    state: TransitUiState,
    onSelectCard: (String) -> Unit,
    onTopUp: (String, Int) -> Unit,
    onCreateCard: (String, String, String?, Int) -> Unit,
    onSetHome: (String) -> Unit,
    onToggleHce: (Boolean) -> Unit
) {
    val active = state.activeCard
    var addMode by remember { mutableStateOf<String?>(null) }
    var newLabel by remember { mutableStateOf("") }
    var newUid by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item { Spacer(Modifier.height(8.dp)) }
        item {
            Text("Transit Card", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 8.dp)) {
                Button(onClick = { addMode = "virtual" }, modifier = Modifier.weight(1f)) {
                    Text("New Virtual Card")
                }
                OutlinedButton(onClick = { addMode = "nfc_tag" }, modifier = Modifier.weight(1f)) {
                    Text("Register NFC Tag")
                }
            }
        }

        if (addMode != null) {
            item {
                Card(shape = RoundedCornerShape(20.dp)) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(
                            if (addMode == "nfc_tag") "Register NFC Tag" else "Create Virtual Card",
                            fontWeight = FontWeight.SemiBold
                        )
                        OutlinedTextField(
                            value = newLabel,
                            onValueChange = { newLabel = it },
                            label = { Text("Card label") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        if (addMode == "nfc_tag") {
                            OutlinedTextField(
                                value = newUid,
                                onValueChange = { newUid = it.uppercase() },
                                label = { Text("Tag UID (optional 8 hex chars)") },
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = {
                                    onCreateCard(newLabel, addMode!!, newUid.ifBlank { null }, if (addMode == "virtual") 1000 else 500)
                                    newLabel = ""
                                    newUid = ""
                                    addMode = null
                                },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Save")
                            }
                            OutlinedButton(onClick = { addMode = null }, modifier = Modifier.weight(1f)) {
                                Text("Cancel")
                            }
                        }
                    }
                }
            }
        }

        if (active != null) {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(PySlate900, RoundedCornerShape(24.dp))
                        .padding(20.dp)
                ) {
                    Text("MRT Putrajaya Line · ${active.type}", color = PyGold, style = MaterialTheme.typography.labelMedium)
                    Text(active.label, color = Color.White, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(12.dp))
                    Text(TransitRules.formatSen(active.balanceSen), color = Color.White, style = MaterialTheme.typography.displaySmall, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(active.uid, color = Color(0xFFCBD5E1), fontFamily = FontFamily.Monospace)
                        Text(if (active.isBlocked) "Blocked" else "Active", color = Color(0xFFCBD5E1))
                    }
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(1000, 2000, 5000).forEach { sen ->
                        OutlinedButton(onClick = { onTopUp(active.id, sen) }, modifier = Modifier.weight(1f)) {
                            Text("+RM ${sen / 100}")
                        }
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(18.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Phone as transit card (HCE)", fontWeight = FontWeight.SemiBold)
                        Text(
                            "AID ${TransitRules.HCE_AID_HEX} · SW 9000",
                            fontFamily = FontFamily.Monospace,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Switch(checked = state.settings.hceEnabled, onCheckedChange = onToggleHce)
                }
            }
        }

        item {
            StationDropdown("Home station", state.userProfile.homeStationCode, onSetHome)
        }

        item { Text("Registered cards", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold) }
        items(state.cards, key = { it.id }) { card ->
            Card(
                modifier = Modifier.fillMaxWidth().clickable { onSelectCard(card.id) },
                shape = RoundedCornerShape(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(card.label, fontWeight = FontWeight.SemiBold)
                        Text("${card.uid}${if (card.isBlocked) " · Blocked" else ""}", fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.bodySmall)
                    }
                    Text(TransitRules.formatSen(card.balanceSen), fontWeight = FontWeight.Bold)
                }
            }
        }

        item { Text("History", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold) }
        items(state.transactions.filter { it.cardId == active?.id }, key = { it.uuid }) { tx ->
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(tx.description, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                Text(
                    "${if (tx.amountSen >= 0) "+" else ""}${TransitRules.formatSen(tx.amountSen)}",
                    fontWeight = FontWeight.SemiBold
                )
            }
            HorizontalDivider()
        }
        item { Spacer(Modifier.height(16.dp)) }
    }
}
