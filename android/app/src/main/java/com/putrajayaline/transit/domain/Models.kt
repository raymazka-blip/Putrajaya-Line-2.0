package com.putrajayaline.transit.domain

enum class FareType(val label: String) {
    CARD("Card"),
    CASH("Cash"),
    CONCESSION("Concession")
}

enum class TicketStatus(val label: String) {
    ACTIVE("Active"),
    IN_TRANSIT("In transit"),
    USED("Used"),
    EXPIRED("Expired")
}

enum class GateDirection(val label: String) {
    ENTRY("Entry"),
    EXIT("Exit")
}

enum class GateMethod(val label: String) {
    PHONE_CARD("Phone Card"),
    NFC_TAG("NFC Tag"),
    QR_TICKET("QR Ticket"),
    OPEN_PAYMENT("Open Payment")
}

enum class ThemePreference(val label: String) {
    LIGHT("Light"),
    DARK("Dark"),
    SYSTEM("System")
}

data class TransitCard(
    val id: String,
    val uid: String,
    val label: String,
    val type: String, // "virtual" or "nfc_tag"
    val balanceSen: Int,
    val lastKnownBalanceSen: Int,
    val isBlocked: Boolean,
    val isActiveJourney: Boolean,
    val entryStationCode: String?,
    val entryTimeMs: Long?,
    val createdAtMs: Long
)

data class QrTicketPayload(
    val ticketId: String,
    val originCode: String,
    val destinationCode: String,
    val fareType: FareType,
    val fareSen: Int,
    val issuedAtMs: Long,
    val expiresAtMs: Long,
    val nonce: String
)

data class QrTicket(
    val id: String,
    val payload: QrTicketPayload,
    val signatureHex: String,
    val status: TicketStatus,
    val entryStationCode: String?,
    val entryTimeMs: Long?,
    val exitStationCode: String?,
    val exitTimeMs: Long?,
    val source: String, // "app" or "kiosk"
    val transactionUuid: String
)

data class WalletTransaction(
    val uuid: String,
    val cardId: String?,
    val kind: String,
    val amountSen: Int,
    val description: String,
    val stationCode: String?,
    val createdAtMs: Long
)

data class TripRecord(
    val id: String,
    val transactionUuid: String,
    val originCode: String,
    val destinationCode: String,
    val fareSen: Int,
    val method: GateMethod,
    val fareType: FareType,
    val startedAtMs: Long,
    val completedAtMs: Long
)

data class GateRecord(
    val uuid: String,
    val stationCode: String,
    val direction: GateDirection,
    val method: GateMethod,
    val credentialRef: String,
    val outcome: String, // "open" or "closed"
    val reason: String,
    val fareSen: Int,
    val balanceAfterSen: Int?,
    val isOffline: Boolean,
    val createdAtMs: Long,
    val hmacHex: String,
    val synced: Boolean,
    val syncedAtMs: Long?
)

data class OpenPaymentProfile(
    val enabled: Boolean = true,
    val tokenId: String = "pyt_8c41d9e20a7b",
    val maskedLabel: String = "Account Token •••• 4821",
    val simulateDecline: Boolean = false,
    val isActiveJourney: Boolean = false,
    val entryStationCode: String? = null,
    val entryTimeMs: Long? = null,
    val lastChargedFareSen: Int? = null,
    val lastStatusMessage: String? = null
)

data class UserProfile(
    val fullName: String = "Daniel Hakim",
    val email: String = "daniel.hakim@example.my",
    val homeStationCode: String = "PY21",
    val defaultFareType: FareType = FareType.CARD
)

data class AppSettings(
    val theme: ThemePreference = ThemePreference.LIGHT,
    val offlineGateMode: Boolean = false,
    val hceEnabled: Boolean = true,
    val privacyShareUsage: Boolean = false,
    val privacyRetentionDays: Int = 90
)

data class OperationsSampleRecord(
    val id: String,
    val dateKey: String,
    val stationCode: String,
    val entries: Int,
    val exits: Int,
    val revenueSen: Int,
    val faults: Int,
    val faultDetail: String
)

data class FareBreakdown(
    val stops: Int,
    val cardFareSen: Int,
    val cashFareSen: Int,
    val concessionFareSen: Int,
    val selectedFareSen: Int
)

data class ChangeItem(
    val denominationSen: Int,
    val label: String,
    val count: Int
)

data class GateDecision(
    val isOpen: Boolean,
    val reason: String,
    val fareSen: Int,
    val balanceAfterSen: Int?,
    val suggestTopUp: Boolean = false,
    val suggestFallback: Boolean = false
)
