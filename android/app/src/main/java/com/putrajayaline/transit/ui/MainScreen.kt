package com.putrajayaline.transit.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.ConfirmationNumber
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Place
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import com.putrajayaline.transit.ui.screens.AccountScreen
import com.putrajayaline.transit.ui.screens.CardScreen
import com.putrajayaline.transit.ui.screens.HomeScreen
import com.putrajayaline.transit.ui.screens.StationsScreen
import com.putrajayaline.transit.ui.screens.TicketsScreen
import com.putrajayaline.transit.ui.screens.staff.StaffScreen

enum class PassengerTab(val label: String, val icon: ImageVector) {
    HOME("Home", Icons.Default.Home),
    STATIONS("Stations", Icons.Default.Place),
    TICKETS("Tickets", Icons.Default.ConfirmationNumber),
    CARD("Card", Icons.Default.CreditCard),
    ACCOUNT("Account", Icons.Default.AccountCircle)
}

@Composable
fun MainScreen(state: TransitUiState, vm: TransitViewModel) {
    var activeTab by remember { mutableStateOf(PassengerTab.HOME) }
    var staffUnlocked by remember { mutableStateOf(false) }
    var ticketOrigin by remember { mutableStateOf(state.userProfile.homeStationCode) }
    var ticketDest by remember { mutableStateOf(if (state.userProfile.homeStationCode == "PY41") "PY21" else "PY41") }
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(state.toastMessage) {
        val msg = state.toastMessage
        if (msg != null) {
            snackbarHostState.showSnackbar(msg)
            vm.clearToast()
        }
    }

    if (staffUnlocked) {
        Scaffold(snackbarHost = { SnackbarHost(snackbarHostState) }) { padding ->
            Box(modifier = Modifier.fillMaxSize().padding(padding)) {
                StaffScreen(
                    state = state,
                    vm = vm,
                    onExit = { staffUnlocked = false }
                )
            }
        }
        return
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        bottomBar = {
            NavigationBar {
                PassengerTab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = activeTab == tab,
                        onClick = { activeTab = tab },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label) }
                    )
                }
            }
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            when (activeTab) {
                PassengerTab.HOME -> HomeScreen(
                    state = state,
                    onNavigate = { activeTab = it },
                    onQuickTopUp = { sen -> state.activeCard?.id?.let { vm.topUp(it, sen) } }
                )
                PassengerTab.STATIONS -> StationsScreen(
                    homeStationCode = state.userProfile.homeStationCode,
                    onBuyFromStation = { origin, dest ->
                        ticketOrigin = origin
                        ticketDest = dest
                        activeTab = PassengerTab.TICKETS
                    },
                    onSetHome = { code -> vm.updateProfile(state.userProfile.copy(homeStationCode = code)) }
                )
                PassengerTab.TICKETS -> TicketsScreen(
                    state = state,
                    initialOrigin = ticketOrigin,
                    initialDestination = ticketDest,
                    onBuyTicket = { o, d, ft, cb -> vm.buyTicket(o, d, ft, cb) }
                )
                PassengerTab.CARD -> CardScreen(
                    state = state,
                    onSelectCard = { vm.selectCard(it) },
                    onTopUp = { id, sen -> vm.topUp(id, sen) },
                    onCreateCard = { label, type, uid, sen -> vm.createCard(label, type, uid, sen) },
                    onSetHome = { code -> vm.updateProfile(state.userProfile.copy(homeStationCode = code)) },
                    onToggleHce = { vm.updateSettings(state.settings.copy(hceEnabled = it)) }
                )
                PassengerTab.ACCOUNT -> AccountScreen(
                    state = state,
                    onUpdateProfile = { vm.updateProfile(it) },
                    onUpdateOpenPayment = { vm.updateOpenPayment(it) },
                    onUpdateSettings = { vm.updateSettings(it) },
                    onNavigate = { activeTab = it },
                    onVerifyPin = { vm.verifyStaffPin(it) },
                    onUnlockStaff = { staffUnlocked = true }
                )
            }
        }
    }
}
