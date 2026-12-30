package com.putrajayaline.transit.ui.screens.staff

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.putrajayaline.transit.ui.TransitUiState
import com.putrajayaline.transit.ui.TransitViewModel

enum class StaffTab(val label: String) {
    KIOSK("Kiosk"),
    GATE("Gate"),
    OPERATIONS("Operations"),
    SECURITY("Security")
}

@Composable
fun StaffScreen(state: TransitUiState, vm: TransitViewModel, onExit: () -> Unit) {
    var tab by remember { mutableStateOf(StaffTab.GATE) }
    var showChangePin by remember { mutableStateOf(false) }
    var newPin by remember { mutableStateOf("") }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("Putrajaya Line", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelMedium)
                Text("Station Operations", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = { showChangePin = true }) { Text("PIN") }
                Button(onClick = onExit) { Text("Exit") }
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            StaffTab.entries.forEach { t ->
                FilterChip(selected = tab == t, onClick = { tab = t }, label = { Text(t.label) })
            }
        }

        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            when (tab) {
                StaffTab.KIOSK -> KioskScreen(
                    defaultOrigin = state.userProfile.homeStationCode,
                    onIssue = { o, d, ft, cb -> vm.issueKioskTicket(o, d, ft, cb) }
                )
                StaffTab.GATE -> GateScreen(
                    state = state,
                    onToggleOffline = { vm.updateSettings(state.settings.copy(offlineGateMode = it)) },
                    onTap = { s, dir, m, uid, tid, tamper, cb ->
                        vm.processGateTap(s, dir, m, uid, tid, tamper, cb)
                    }
                )
                StaffTab.OPERATIONS -> OperationsScreen(state = state)
                StaffTab.SECURITY -> SecurityScreen(
                    state = state,
                    onSyncNow = { vm.syncNow() },
                    onToggleBlock = { uid, blocked -> vm.setCardBlocked(uid, blocked) }
                )
            }
        }
    }

    if (showChangePin) {
        AlertDialog(
            onDismissRequest = { showChangePin = false },
            title = { Text("Change staff PIN") },
            text = {
                OutlinedTextField(
                    value = newPin,
                    onValueChange = { newPin = it.filter(Char::isDigit).take(4) },
                    label = { Text("New 4-digit PIN") },
                    singleLine = true
                )
            },
            confirmButton = {
                Button(
                    enabled = newPin.length == 4,
                    onClick = {
                        vm.updateStaffPin(newPin)
                        newPin = ""
                        showChangePin = false
                    }
                ) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { showChangePin = false }) { Text("Cancel") }
            }
        )
    }
}
