package com.putrajayaline.transit.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.putrajayaline.transit.domain.FareType
import com.putrajayaline.transit.domain.GateDirection
import com.putrajayaline.transit.domain.GateMethod
import com.putrajayaline.transit.domain.GateRecord
import com.putrajayaline.transit.domain.OperationsSampleRecord
import com.putrajayaline.transit.domain.QrTicket
import com.putrajayaline.transit.domain.QrTicketPayload
import com.putrajayaline.transit.domain.TicketStatus
import com.putrajayaline.transit.domain.TransitCard
import com.putrajayaline.transit.domain.TripRecord
import com.putrajayaline.transit.domain.WalletTransaction

@Entity(tableName = "cards")
data class TransitCardEntity(
    @PrimaryKey val id: String,
    val uid: String,
    val label: String,
    val type: String,
    val balanceSen: Int,
    val lastKnownBalanceSen: Int,
    val isBlocked: Boolean,
    val isActiveJourney: Boolean,
    val entryStationCode: String?,
    val entryTimeMs: Long?,
    val createdAtMs: Long
) {
    fun toDomain() = TransitCard(
        id, uid, label, type, balanceSen, lastKnownBalanceSen,
        isBlocked, isActiveJourney, entryStationCode, entryTimeMs, createdAtMs
    )
}

fun TransitCard.toEntity() = TransitCardEntity(
    id, uid, label, type, balanceSen, lastKnownBalanceSen,
    isBlocked, isActiveJourney, entryStationCode, entryTimeMs, createdAtMs
)

@Entity(tableName = "qr_tickets")
data class QrTicketEntity(
    @PrimaryKey val id: String,
    val originCode: String,
    val destinationCode: String,
    val fareType: String,
    val fareSen: Int,
    val issuedAtMs: Long,
    val expiresAtMs: Long,
    val nonce: String,
    val signatureHex: String,
    val status: String,
    val entryStationCode: String?,
    val entryTimeMs: Long?,
    val exitStationCode: String?,
    val exitTimeMs: Long?,
    val source: String,
    val transactionUuid: String
) {
    fun toDomain() = QrTicket(
        id = id,
        payload = QrTicketPayload(
            ticketId = id,
            originCode = originCode,
            destinationCode = destinationCode,
            fareType = FareType.valueOf(fareType),
            fareSen = fareSen,
            issuedAtMs = issuedAtMs,
            expiresAtMs = expiresAtMs,
            nonce = nonce
        ),
        signatureHex = signatureHex,
        status = TicketStatus.valueOf(status),
        entryStationCode = entryStationCode,
        entryTimeMs = entryTimeMs,
        exitStationCode = exitStationCode,
        exitTimeMs = exitTimeMs,
        source = source,
        transactionUuid = transactionUuid
    )
}

fun QrTicket.toEntity() = QrTicketEntity(
    id = id,
    originCode = payload.originCode,
    destinationCode = payload.destinationCode,
    fareType = payload.fareType.name,
    fareSen = payload.fareSen,
    issuedAtMs = payload.issuedAtMs,
    expiresAtMs = payload.expiresAtMs,
    nonce = payload.nonce,
    signatureHex = signatureHex,
    status = status.name,
    entryStationCode = entryStationCode,
    entryTimeMs = entryTimeMs,
    exitStationCode = exitStationCode,
    exitTimeMs = exitTimeMs,
    source = source,
    transactionUuid = transactionUuid
)

@Entity(tableName = "wallet_transactions")
data class WalletTransactionEntity(
    @PrimaryKey val uuid: String,
    val cardId: String?,
    val kind: String,
    val amountSen: Int,
    val description: String,
    val stationCode: String?,
    val createdAtMs: Long
) {
    fun toDomain() = WalletTransaction(uuid, cardId, kind, amountSen, description, stationCode, createdAtMs)
}

fun WalletTransaction.toEntity() = WalletTransactionEntity(uuid, cardId, kind, amountSen, description, stationCode, createdAtMs)

@Entity(tableName = "trips")
data class TripEntity(
    @PrimaryKey val id: String,
    val transactionUuid: String,
    val originCode: String,
    val destinationCode: String,
    val fareSen: Int,
    val method: String,
    val fareType: String,
    val startedAtMs: Long,
    val completedAtMs: Long
) {
    fun toDomain() = TripRecord(
        id, transactionUuid, originCode, destinationCode, fareSen,
        GateMethod.valueOf(method), FareType.valueOf(fareType), startedAtMs, completedAtMs
    )
}

fun TripRecord.toEntity() = TripEntity(
    id, transactionUuid, originCode, destinationCode, fareSen,
    method.name, fareType.name, startedAtMs, completedAtMs
)

@Entity(tableName = "gate_records")
data class GateRecordEntity(
    @PrimaryKey val uuid: String,
    val stationCode: String,
    val direction: String,
    val method: String,
    val credentialRef: String,
    val outcome: String,
    val reason: String,
    val fareSen: Int,
    val balanceAfterSen: Int?,
    val isOffline: Boolean,
    val createdAtMs: Long,
    val hmacHex: String,
    val synced: Boolean,
    val syncedAtMs: Long?
) {
    fun toDomain() = GateRecord(
        uuid, stationCode, GateDirection.valueOf(direction), GateMethod.valueOf(method),
        credentialRef, outcome, reason, fareSen, balanceAfterSen, isOffline,
        createdAtMs, hmacHex, synced, syncedAtMs
    )
}

fun GateRecord.toEntity() = GateRecordEntity(
    uuid, stationCode, direction.name, method.name, credentialRef, outcome,
    reason, fareSen, balanceAfterSen, isOffline, createdAtMs, hmacHex, synced, syncedAtMs
)

@Entity(tableName = "blocked_cards")
data class BlockedCardEntity(
    @PrimaryKey val uid: String,
    val blockedAtMs: Long
)

/** Separate table so sample operations analytics never mix with live transactions. */
@Entity(tableName = "operations_sample")
data class OperationsSampleEntity(
    @PrimaryKey val id: String,
    val dateKey: String,
    val stationCode: String,
    val entries: Int,
    val exits: Int,
    val revenueSen: Int,
    val faults: Int,
    val faultDetail: String
) {
    fun toDomain() = OperationsSampleRecord(id, dateKey, stationCode, entries, exits, revenueSen, faults, faultDetail)
}
