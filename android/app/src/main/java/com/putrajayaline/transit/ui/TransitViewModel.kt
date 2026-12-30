package com.putrajayaline.transit.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.putrajayaline.transit.data.TransitRepository
import com.putrajayaline.transit.domain.AppSettings
import com.putrajayaline.transit.domain.FareType
import com.putrajayaline.transit.domain.GateDecision
import com.putrajayaline.transit.domain.GateDirection
import com.putrajayaline.transit.domain.GateMethod
import com.putrajayaline.transit.domain.GateRecord
import com.putrajayaline.transit.domain.OpenPaymentProfile
import com.putrajayaline.transit.domain.OperationsSampleRecord
import com.putrajayaline.transit.domain.QrTicket
import com.putrajayaline.transit.domain.TransitCard
import com.putrajayaline.transit.domain.TripRecord
import com.putrajayaline.transit.domain.UserProfile
import com.putrajayaline.transit.domain.WalletTransaction
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class TransitUiState(
    val cards: List<TransitCard> = emptyList(),
    val activeCardId: String? = null,
    val tickets: List<QrTicket> = emptyList(),
    val trips: List<TripRecord> = emptyList(),
    val transactions: List<WalletTransaction> = emptyList(),
    val gateRecords: List<GateRecord> = emptyList(),
    val blockedUids: List<String> = emptyList(),
    val sampleOperations: List<OperationsSampleRecord> = emptyList(),
    val userProfile: UserProfile = UserProfile(),
    val openPayment: OpenPaymentProfile = OpenPaymentProfile(),
    val settings: AppSettings = AppSettings(),
    val toastMessage: String? = null
) {
    val activeCard: TransitCard?
        get() = cards.firstOrNull { it.id == activeCardId } ?: cards.firstOrNull()
}

class TransitViewModel(private val repo: TransitRepository) : ViewModel() {
    private val toastFlow = MutableStateFlow<String?>(null)

    private val dbFlow = combine(
        repo.cards,
        repo.tickets,
        repo.trips,
        repo.transactions,
        repo.gateRecords
    ) { cards, tickets, trips, txs, gates ->
        listOf(cards, tickets, trips, txs, gates)
    }

    private val metaFlow = combine(
        repo.blockedUids,
        repo.sampleOperations,
        repo.userProfile,
        repo.openPayment,
        repo.settings
    ) { blocked, samples, profile, op, settings ->
        listOf(blocked, samples, profile, op, settings)
    }

    @Suppress("UNCHECKED_CAST")
    val uiState: StateFlow<TransitUiState> = combine(
        dbFlow,
        metaFlow,
        repo.activeCardId,
        toastFlow
    ) { dbPart, metaPart, activeId, toast ->
        TransitUiState(
            cards = dbPart[0] as List<TransitCard>,
            tickets = dbPart[1] as List<QrTicket>,
            trips = dbPart[2] as List<TripRecord>,
            transactions = dbPart[3] as List<WalletTransaction>,
            gateRecords = dbPart[4] as List<GateRecord>,
            blockedUids = metaPart[0] as List<String>,
            sampleOperations = metaPart[1] as List<OperationsSampleRecord>,
            userProfile = metaPart[2] as UserProfile,
            openPayment = metaPart[3] as OpenPaymentProfile,
            settings = metaPart[4] as AppSettings,
            activeCardId = activeId,
            toastMessage = toast
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), TransitUiState())

    init {
        viewModelScope.launch { repo.seedIfNeeded() }
    }

    fun clearToast() {
        toastFlow.value = null
    }

    fun showToast(message: String) {
        toastFlow.value = message
    }

    fun selectCard(cardId: String) {
        repo.setActiveCardId(cardId)
    }

    fun topUp(cardId: String, amountSen: Int) {
        viewModelScope.launch {
            repo.topUpCard(cardId, amountSen)
                .onSuccess { showToast("Balance topped up.") }
                .onFailure { showToast(it.message ?: "Unable to top up.") }
        }
    }

    fun createCard(label: String, type: String, uid: String?, initialSen: Int) {
        viewModelScope.launch {
            repo.createCard(label, type, uid, initialSen)
                .onSuccess { showToast("${it.label} added.") }
                .onFailure { showToast(it.message ?: "Unable to add card.") }
        }
    }

    fun buyTicket(
        originCode: String,
        destinationCode: String,
        fareType: FareType,
        onIssued: (QrTicket) -> Unit
    ) {
        val cardId = uiState.value.activeCard?.id
        viewModelScope.launch {
            repo.issueSignedQrTicket(originCode, destinationCode, fareType, "app", cardId)
                .onSuccess {
                    onIssued(it)
                    showToast("Signed QR ticket issued.")
                }
                .onFailure { showToast(it.message ?: "Could not buy ticket.") }
        }
    }

    fun issueKioskTicket(
        originCode: String,
        destinationCode: String,
        fareType: FareType,
        onIssued: (QrTicket) -> Unit
    ) {
        viewModelScope.launch {
            repo.issueSignedQrTicket(originCode, destinationCode, fareType, "kiosk", null)
                .onSuccess { onIssued(it) }
                .onFailure { showToast(it.message ?: "Could not issue ticket.") }
        }
    }

    fun processGateTap(
        stationCode: String,
        direction: GateDirection,
        method: GateMethod,
        cardUid: String?,
        ticketId: String?,
        tamperQr: Boolean,
        onResult: (GateDecision) -> Unit
    ) {
        viewModelScope.launch {
            val res = repo.processGateTap(stationCode, direction, method, cardUid, ticketId, tamperQr)
            onResult(res)
        }
    }

    fun syncNow() {
        viewModelScope.launch {
            val count = repo.syncNow()
            showToast("Synced $count pending record(s).")
        }
    }

    fun setCardBlocked(uid: String, blocked: Boolean) {
        viewModelScope.launch {
            repo.setCardBlocked(uid, blocked)
            showToast(if (blocked) "Blocked $uid." else "Unblocked $uid.")
        }
    }

    fun updateProfile(profile: UserProfile) = repo.updateProfile(profile)
    fun updateOpenPayment(profile: OpenPaymentProfile) = repo.updateOpenPayment(profile)
    fun updateSettings(settings: AppSettings) = repo.updateSettings(settings)
    fun verifyStaffPin(pin: String): Boolean = repo.verifyStaffPin(pin)
    fun updateStaffPin(pin: String) {
        repo.updateStaffPin(pin)
        showToast("Staff PIN updated.")
    }

    class Factory(private val repo: TransitRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return TransitViewModel(repo) as T
        }
    }
}
