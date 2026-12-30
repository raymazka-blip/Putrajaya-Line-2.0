package com.putrajayaline.transit.data

import android.content.Context
import com.putrajayaline.transit.data.local.BlockedCardEntity
import com.putrajayaline.transit.data.local.OperationsSampleEntity
import com.putrajayaline.transit.data.local.TransitDatabase
import com.putrajayaline.transit.data.local.toEntity
import com.putrajayaline.transit.domain.AppSettings
import com.putrajayaline.transit.domain.FareType
import com.putrajayaline.transit.domain.GateDecision
import com.putrajayaline.transit.domain.GateDirection
import com.putrajayaline.transit.domain.GateMethod
import com.putrajayaline.transit.domain.GateRecord
import com.putrajayaline.transit.domain.OpenPaymentProfile
import com.putrajayaline.transit.domain.OperationsSampleRecord
import com.putrajayaline.transit.domain.PutrajayaStations
import com.putrajayaline.transit.domain.QrTicket
import com.putrajayaline.transit.domain.QrTicketPayload
import com.putrajayaline.transit.domain.ThemePreference
import com.putrajayaline.transit.domain.TicketStatus
import com.putrajayaline.transit.domain.TransitCard
import com.putrajayaline.transit.domain.TransitRules
import com.putrajayaline.transit.domain.TripRecord
import com.putrajayaline.transit.domain.UserProfile
import com.putrajayaline.transit.domain.WalletTransaction
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.Random
import java.util.UUID

/**
 * Backend-swappable repository boundary. Currently backed by Room + Android Keystore + SharedPreferences.
 */
interface TransitRepository {
    val cards: Flow<List<TransitCard>>
    val tickets: Flow<List<QrTicket>>
    val trips: Flow<List<TripRecord>>
    val transactions: Flow<List<WalletTransaction>>
    val gateRecords: Flow<List<GateRecord>>
    val blockedUids: Flow<List<String>>
    val sampleOperations: Flow<List<OperationsSampleRecord>>
    val userProfile: StateFlow<UserProfile>
    val openPayment: StateFlow<OpenPaymentProfile>
    val settings: StateFlow<AppSettings>
    val activeCardId: StateFlow<String?>

    suspend fun seedIfNeeded()
    fun setActiveCardId(cardId: String)
    suspend fun topUpCard(cardId: String, amountSen: Int, txUuid: String = UUID.randomUUID().toString()): Result<Unit>
    suspend fun createCard(label: String, type: String, uid: String?, initialBalanceSen: Int): Result<TransitCard>
    suspend fun issueSignedQrTicket(originCode: String, destinationCode: String, fareType: FareType, source: String, payFromCardId: String?, txUuid: String = UUID.randomUUID().toString()): Result<QrTicket>
    suspend fun processGateTap(stationCode: String, direction: GateDirection, method: GateMethod, cardUid: String?, ticketId: String?, tamperQr: Boolean, txUuid: String = UUID.randomUUID().toString()): GateDecision
    suspend fun syncNow(): Int
    suspend fun setCardBlocked(uid: String, blocked: Boolean)
    fun updateProfile(profile: UserProfile)
    fun updateOpenPayment(profile: OpenPaymentProfile)
    fun updateSettings(settings: AppSettings)
    fun verifyStaffPin(pin: String): Boolean
    fun updateStaffPin(newPin: String)
}

class RoomTransitRepository(
    private val context: Context,
    private val db: TransitDatabase
) : TransitRepository {
    private val dao = db.transitDao()
    private val prefs = context.getSharedPreferences("pyline_prefs", Context.MODE_PRIVATE)

    override val cards: Flow<List<TransitCard>> = dao.observeCards().map { list -> list.map { it.toDomain() } }
    override val tickets: Flow<List<QrTicket>> = dao.observeTickets().map { list -> list.map { it.toDomain() } }
    override val trips: Flow<List<TripRecord>> = dao.observeTrips().map { list -> list.map { it.toDomain() } }
    override val transactions: Flow<List<WalletTransaction>> = dao.observeTransactions().map { list -> list.map { it.toDomain() } }
    override val gateRecords: Flow<List<GateRecord>> = dao.observeGateRecords().map { list -> list.map { it.toDomain() } }
    override val blockedUids: Flow<List<String>> = dao.observeBlockedUids()
    override val sampleOperations: Flow<List<OperationsSampleRecord>> = dao.observeSampleOperations().map { list -> list.map { it.toDomain() } }

    private val _userProfile = MutableStateFlow(loadProfile())
    override val userProfile: StateFlow<UserProfile> = _userProfile.asStateFlow()

    private val _openPayment = MutableStateFlow(loadOpenPayment())
    override val openPayment: StateFlow<OpenPaymentProfile> = _openPayment.asStateFlow()

    private val _settings = MutableStateFlow(loadSettings())
    override val settings: StateFlow<AppSettings> = _settings.asStateFlow()

    private val _activeCardId = MutableStateFlow(prefs.getString("active_card_id", null))
    override val activeCardId: StateFlow<String?> = _activeCardId.asStateFlow()

    override suspend fun seedIfNeeded() {
        if (!prefs.contains("staff_pin_hash")) {
            prefs.edit().putString("staff_pin_hash", CryptoManager.hashPin("2026")).apply()
        }
        val existingPrimary = dao.getCardById("card-primary")
        if (existingPrimary == null && prefs.getBoolean("seeded_v1", false).not()) {
            val now = System.currentTimeMillis()
            val primary = TransitCard(
                id = "card-primary",
                uid = "A47F22C1",
                label = "My Putrajaya Card",
                type = "virtual",
                balanceSen = 2450,
                lastKnownBalanceSen = 2450,
                isBlocked = false,
                isActiveJourney = false,
                entryStationCode = null,
                entryTimeMs = null,
                createdAtMs = now - 14L * 86_400_000L
            )
            val spare = TransitCard(
                id = "card-spare",
                uid = "DE0911F0",
                label = "Spare NFC Tag",
                type = "nfc_tag",
                balanceSen = 1200,
                lastKnownBalanceSen = 1200,
                isBlocked = true,
                isActiveJourney = false,
                entryStationCode = null,
                entryTimeMs = null,
                createdAtMs = now - 30L * 86_400_000L
            )
            dao.upsertCard(primary.toEntity())
            dao.upsertCard(spare.toEntity())
            dao.insertBlockedCard(BlockedCardEntity(spare.uid, now))
            setActiveCardId(primary.id)
            syncHceUid(primary.uid)

            dao.insertTransaction(
                WalletTransaction(
                    uuid = "7e21c0a9-541f-4b88-9d01-33fe8b2019c4",
                    cardId = primary.id,
                    kind = "topup",
                    amountSen = 3000,
                    description = "Quick top up",
                    stationCode = null,
                    createdAtMs = now - 48L * 3_600_000L
                ).toEntity()
            )
            dao.insertTrip(
                TripRecord(
                    id = "trip-4f8a12c0",
                    transactionUuid = "4f8a12c0-7b31-4e92-a114-92d5c1e03841",
                    originCode = "PY21",
                    destinationCode = "PY41",
                    fareSen = 360,
                    method = GateMethod.NFC_TAG,
                    fareType = FareType.CARD,
                    startedAtMs = now - 26L * 3_600_000L,
                    completedAtMs = now - 25L * 3_600_000L
                ).toEntity()
            )
            dao.insertTrip(
                TripRecord(
                    id = "trip-9b3d44e1",
                    transactionUuid = "9b3d44e1-2c08-4f17-8e52-1a7c094d66b2",
                    originCode = "PY09",
                    destinationCode = "PY21",
                    fareSen = 300,
                    method = GateMethod.PHONE_CARD,
                    fareType = FareType.CARD,
                    startedAtMs = now - 5L * 3_600_000L,
                    completedAtMs = now - 4L * 3_600_000L
                ).toEntity()
            )
            prefs.edit().putBoolean("seeded_v1", true).apply()
        }

        if (dao.sampleOperationsCount() == 0) {
            dao.insertSampleOperations(buildWeeklySampleEntities())
        }
    }

    override fun setActiveCardId(cardId: String) {
        _activeCardId.value = cardId
        prefs.edit().putString("active_card_id", cardId).apply()
    }

    private fun syncHceUid(uid: String) {
        prefs.edit().putString("active_card_uid", uid.uppercase()).apply()
    }

    override suspend fun topUpCard(cardId: String, amountSen: Int, txUuid: String): Result<Unit> {
        if (amountSen <= 0) return Result.failure(IllegalArgumentException("Enter a valid amount."))
        if (amountSen > 50_000) return Result.failure(IllegalArgumentException("Maximum single top up is RM 500.00."))
        if (dao.hasTransaction(txUuid)) return Result.success(Unit)
        val card = dao.getCardById(cardId) ?: return Result.failure(IllegalArgumentException("Card not found."))
        val updated = card.copy(
            balanceSen = card.balanceSen + amountSen,
            lastKnownBalanceSen = card.balanceSen + amountSen
        )
        dao.upsertCard(updated)
        dao.insertTransaction(
            WalletTransaction(
                uuid = txUuid,
                cardId = card.id,
                kind = "topup",
                amountSen = amountSen,
                description = "Top up (${card.label})",
                stationCode = null,
                createdAtMs = System.currentTimeMillis()
            ).toEntity()
        )
        return Result.success(Unit)
    }

    override suspend fun createCard(
        label: String,
        type: String,
        uid: String?,
        initialBalanceSen: Int
    ): Result<TransitCard> {
        val cleanLabel = label.trim().ifEmpty { if (type == "nfc_tag") "My NFC Tag" else "Virtual Card" }
        val cleanUid = uid?.trim()?.uppercase()?.filter { it.isLetterOrDigit() }?.take(8)
            ?.takeIf { it.isNotEmpty() }
            ?: UUID.randomUUID().toString().replace("-", "").take(8).uppercase()

        if (dao.getCardByUid(cleanUid) != null) {
            return Result.failure(IllegalArgumentException("Card ID $cleanUid is already registered."))
        }
        val card = TransitCard(
            id = "card-${UUID.randomUUID().toString().take(8)}",
            uid = cleanUid,
            label = cleanLabel,
            type = type,
            balanceSen = initialBalanceSen.coerceAtLeast(0),
            lastKnownBalanceSen = initialBalanceSen.coerceAtLeast(0),
            isBlocked = false,
            isActiveJourney = false,
            entryStationCode = null,
            entryTimeMs = null,
            createdAtMs = System.currentTimeMillis()
        )
        dao.upsertCard(card.toEntity())
        setActiveCardId(card.id)
        syncHceUid(card.uid)
        if (card.balanceSen > 0) {
            dao.insertTransaction(
                WalletTransaction(
                    uuid = UUID.randomUUID().toString(),
                    cardId = card.id,
                    kind = "topup",
                    amountSen = card.balanceSen,
                    description = "Initial balance (${card.label})",
                    stationCode = null,
                    createdAtMs = System.currentTimeMillis()
                ).toEntity()
            )
        }
        return Result.success(card)
    }

    override suspend fun issueSignedQrTicket(
        originCode: String,
        destinationCode: String,
        fareType: FareType,
        source: String,
        payFromCardId: String?,
        txUuid: String
    ): Result<QrTicket> {
        val (allowed, reason) = TransitRules.canPurchaseTicket(originCode, destinationCode)
        if (!allowed) return Result.failure(IllegalArgumentException(reason))

        dao.getTicketByTxUuid(txUuid)?.let { return Result.success(it.toDomain()) }

        val fare = TransitRules.calculateFare(originCode, destinationCode, fareType)
            ?: return Result.failure(IllegalArgumentException("Unable to calculate fare."))

        if (source == "app" && payFromCardId != null) {
            val card = dao.getCardById(payFromCardId)
                ?: return Result.failure(IllegalArgumentException("Transit card not found."))
            if (card.balanceSen < fare.selectedFareSen) {
                return Result.failure(
                    IllegalArgumentException("Insufficient balance (${TransitRules.formatSen(card.balanceSen)}).")
                )
            }
            val nextBal = (card.balanceSen - fare.selectedFareSen).coerceAtLeast(0)
            dao.upsertCard(card.copy(balanceSen = nextBal, lastKnownBalanceSen = nextBal))
            dao.insertTransaction(
                WalletTransaction(
                    uuid = txUuid,
                    cardId = card.id,
                    kind = "ticket_purchase",
                    amountSen = -fare.selectedFareSen,
                    description = "QR ticket $originCode to $destinationCode",
                    stationCode = originCode,
                    createdAtMs = System.currentTimeMillis()
                ).toEntity()
            )
        }

        val now = System.currentTimeMillis()
        val id = "PYT-${UUID.randomUUID().toString().replace("-", "").take(10).uppercase()}"
        val payload = QrTicketPayload(
            ticketId = id,
            originCode = originCode,
            destinationCode = destinationCode,
            fareType = fareType,
            fareSen = fare.selectedFareSen,
            issuedAtMs = now,
            expiresAtMs = now + TransitRules.QR_VALIDITY_MS,
            nonce = UUID.randomUUID().toString().take(8)
        )
        val sig = CryptoManager.signQrPayload(payload)
        val ticket = QrTicket(
            id = id,
            payload = payload,
            signatureHex = sig,
            status = TicketStatus.ACTIVE,
            entryStationCode = null,
            entryTimeMs = null,
            exitStationCode = null,
            exitTimeMs = null,
            source = source,
            transactionUuid = txUuid
        )
        dao.upsertTicket(ticket.toEntity())
        return Result.success(ticket)
    }

    override suspend fun processGateTap(
        stationCode: String,
        direction: GateDirection,
        method: GateMethod,
        cardUid: String?,
        ticketId: String?,
        tamperQr: Boolean,
        txUuid: String
    ): GateDecision {
        val now = System.currentTimeMillis()
        val isOffline = _settings.value.offlineGateMode
        val blockedSet = dao.getBlockedUids().map { it.uppercase() }.toSet()
        val alreadyProcessed = if (dao.hasGateRecord(txUuid) || dao.hasTransaction(txUuid)) setOf(txUuid) else emptySet()

        var credRef = "UNKNOWN"
        val decision: GateDecision = when (method) {
            GateMethod.PHONE_CARD, GateMethod.NFC_TAG -> {
                val uid = cardUid?.trim()?.uppercase().orEmpty()
                credRef = uid.ifEmpty { "UNKNOWN" }
                val card = if (uid.isNotEmpty()) dao.getCardByUid(uid)?.toDomain() else null
                val res = TransitRules.evaluateCardGate(
                    card = card,
                    blockedUids = blockedSet,
                    direction = direction,
                    stationCode = stationCode,
                    isOffline = isOffline,
                    transactionUuid = txUuid,
                    processedUuids = alreadyProcessed
                )
                if (res.isOpen && card != null && !alreadyProcessed.contains(txUuid)) {
                    if (direction == GateDirection.ENTRY) {
                        dao.upsertCard(card.copy(isActiveJourney = true, entryStationCode = stationCode, entryTimeMs = now).toEntity())
                    } else {
                        val nextBal = res.balanceAfterSen ?: (card.balanceSen - res.fareSen).coerceAtLeast(0)
                        dao.upsertCard(
                            card.copy(
                                balanceSen = nextBal,
                                lastKnownBalanceSen = nextBal,
                                isActiveJourney = false,
                                entryStationCode = null,
                                entryTimeMs = null
                            ).toEntity()
                        )
                        if (res.fareSen > 0) {
                            dao.insertTransaction(
                                WalletTransaction(
                                    uuid = txUuid,
                                    cardId = card.id,
                                    kind = "fare",
                                    amountSen = -res.fareSen,
                                    description = "Trip ${card.entryStationCode ?: stationCode} to $stationCode",
                                    stationCode = stationCode,
                                    createdAtMs = now
                                ).toEntity()
                            )
                            dao.insertTrip(
                                TripRecord(
                                    id = "trip-${UUID.randomUUID().toString().take(8)}",
                                    transactionUuid = txUuid,
                                    originCode = card.entryStationCode ?: stationCode,
                                    destinationCode = stationCode,
                                    fareSen = res.fareSen,
                                    method = method,
                                    fareType = FareType.CARD,
                                    startedAtMs = card.entryTimeMs ?: now,
                                    completedAtMs = now
                                ).toEntity()
                            )
                        }
                    }
                }
                res
            }

            GateMethod.OPEN_PAYMENT -> {
                val op = _openPayment.value
                credRef = op.tokenId
                val res = TransitRules.evaluateOpenPaymentGate(op, direction, stationCode)
                if (res.isOpen) {
                    if (direction == GateDirection.ENTRY) {
                        updateOpenPayment(op.copy(isActiveJourney = true, entryStationCode = stationCode, entryTimeMs = now, lastStatusMessage = "Active trip from $stationCode"))
                    } else {
                        updateOpenPayment(op.copy(isActiveJourney = false, entryStationCode = null, entryTimeMs = null, lastChargedFareSen = res.fareSen, lastStatusMessage = "Charged ${TransitRules.formatSen(res.fareSen)} at $stationCode"))
                        dao.insertTrip(
                            TripRecord(
                                id = "trip-${UUID.randomUUID().toString().take(8)}",
                                transactionUuid = txUuid,
                                originCode = op.entryStationCode ?: stationCode,
                                destinationCode = stationCode,
                                fareSen = res.fareSen,
                                method = method,
                                fareType = FareType.CARD,
                                startedAtMs = op.entryTimeMs ?: now,
                                completedAtMs = now
                            ).toEntity()
                        )
                    }
                } else if (res.suggestFallback) {
                    updateOpenPayment(op.copy(lastStatusMessage = res.reason))
                }
                res
            }

            GateMethod.QR_TICKET -> {
                val ticket = ticketId?.let { dao.getTicketById(it)?.toDomain() }
                credRef = ticket?.id ?: "INVALID-QR"
                val sigValid = if (ticket != null) {
                    val verifyPayload = if (tamperQr) ticket.payload.copy(fareSen = (ticket.payload.fareSen - 100).coerceAtLeast(0)) else ticket.payload
                    CryptoManager.verifyQrPayload(verifyPayload, ticket.signatureHex)
                } else false
                val res = TransitRules.evaluateQrGate(ticket, sigValid, direction, stationCode, now)
                if (res.isOpen && ticket != null) {
                    if (direction == GateDirection.ENTRY) {
                        dao.upsertTicket(ticket.copy(status = TicketStatus.IN_TRANSIT, entryStationCode = stationCode, entryTimeMs = now).toEntity())
                    } else {
                        dao.upsertTicket(ticket.copy(status = TicketStatus.USED, exitStationCode = stationCode, exitTimeMs = now).toEntity())
                        dao.insertTrip(
                            TripRecord(
                                id = "trip-${UUID.randomUUID().toString().take(8)}",
                                transactionUuid = txUuid,
                                originCode = ticket.payload.originCode,
                                destinationCode = stationCode,
                                fareSen = ticket.payload.fareSen,
                                method = method,
                                fareType = ticket.payload.fareType,
                                startedAtMs = ticket.entryTimeMs ?: ticket.payload.issuedAtMs,
                                completedAtMs = now
                            ).toEntity()
                        )
                    }
                }
                res
            }
        }

        // Save locally with HMAC-SHA256 BEFORE enqueueing WorkManager sync
        val outcome = if (decision.isOpen) "open" else "closed"
        val canonical = CryptoManager.canonicalGateRecord(
            uuid = txUuid,
            stationCode = stationCode,
            direction = direction.name.lowercase(),
            method = method.name.lowercase(),
            credentialRef = credRef,
            outcome = outcome,
            reason = decision.reason,
            fareSen = decision.fareSen,
            balanceAfterSen = decision.balanceAfterSen,
            isOffline = isOffline,
            createdAtMs = now
        )
        val hmac = CryptoManager.computeGateHmac(canonical)
        dao.insertGateRecord(
            GateRecord(
                uuid = txUuid,
                stationCode = stationCode,
                direction = direction,
                method = method,
                credentialRef = credRef,
                outcome = outcome,
                reason = decision.reason,
                fareSen = decision.fareSen,
                balanceAfterSen = decision.balanceAfterSen,
                isOffline = isOffline,
                createdAtMs = now,
                hmacHex = hmac,
                synced = false,
                syncedAtMs = null
            ).toEntity()
        )
        GateSyncWorker.enqueue(context)
        return decision
    }

    override suspend fun syncNow(): Int {
        val pending = dao.getUnsyncedGateRecords()
        val now = System.currentTimeMillis()
        for (rec in pending) {
            dao.markGateRecordSynced(rec.uuid, now)
        }
        return pending.size
    }

    override suspend fun setCardBlocked(uid: String, blocked: Boolean) {
        val clean = uid.trim().uppercase()
        if (clean.isEmpty()) return
        if (blocked) dao.insertBlockedCard(BlockedCardEntity(clean, System.currentTimeMillis()))
        else dao.removeBlockedCard(clean)
        dao.getCardByUid(clean)?.let { dao.upsertCard(it.copy(isBlocked = blocked)) }
    }

    override fun updateProfile(profile: UserProfile) {
        _userProfile.value = profile
        prefs.edit()
            .putString("profile_name", profile.fullName)
            .putString("profile_email", profile.email)
            .putString("profile_home", profile.homeStationCode)
            .putString("profile_fare", profile.defaultFareType.name)
            .apply()
    }

    override fun updateOpenPayment(profile: OpenPaymentProfile) {
        _openPayment.value = profile
        prefs.edit()
            .putBoolean("op_enabled", profile.enabled)
            .putBoolean("op_decline", profile.simulateDecline)
            .putBoolean("op_active", profile.isActiveJourney)
            .putString("op_entry_code", profile.entryStationCode)
            .putString("op_last_msg", profile.lastStatusMessage)
            .apply()
    }

    override fun updateSettings(settings: AppSettings) {
        _settings.value = settings
        prefs.edit()
            .putString("theme_pref", settings.theme.name)
            .putBoolean("offline_gate", settings.offlineGateMode)
            .putBoolean("hce_enabled", settings.hceEnabled)
            .putBoolean("privacy_share", settings.privacyShareUsage)
            .putInt("privacy_days", settings.privacyRetentionDays)
            .apply()
    }

    override fun verifyStaffPin(pin: String): Boolean {
        val stored = prefs.getString("staff_pin_hash", null) ?: CryptoManager.hashPin("2026")
        return CryptoManager.hashPin(pin) == stored
    }

    override fun updateStaffPin(newPin: String) {
        prefs.edit().putString("staff_pin_hash", CryptoManager.hashPin(newPin)).apply()
    }

    private fun loadProfile() = UserProfile(
        fullName = prefs.getString("profile_name", "Daniel Hakim") ?: "Daniel Hakim",
        email = prefs.getString("profile_email", "daniel.hakim@example.my") ?: "daniel.hakim@example.my",
        homeStationCode = prefs.getString("profile_home", "PY21") ?: "PY21",
        defaultFareType = runCatching {
            FareType.valueOf(prefs.getString("profile_fare", FareType.CARD.name) ?: FareType.CARD.name)
        }.getOrDefault(FareType.CARD)
    )

    private fun loadOpenPayment() = OpenPaymentProfile(
        enabled = prefs.getBoolean("op_enabled", true),
        simulateDecline = prefs.getBoolean("op_decline", false),
        isActiveJourney = prefs.getBoolean("op_active", false),
        entryStationCode = prefs.getString("op_entry_code", null),
        lastStatusMessage = prefs.getString("op_last_msg", null)
    )

    private fun loadSettings() = AppSettings(
        theme = runCatching {
            ThemePreference.valueOf(prefs.getString("theme_pref", ThemePreference.LIGHT.name) ?: ThemePreference.LIGHT.name)
        }.getOrDefault(ThemePreference.LIGHT),
        offlineGateMode = prefs.getBoolean("offline_gate", false),
        hceEnabled = prefs.getBoolean("hce_enabled", true),
        privacyShareUsage = prefs.getBoolean("privacy_share", false),
        privacyRetentionDays = prefs.getInt("privacy_days", 90)
    )

    private fun buildWeeklySampleEntities(): List<OperationsSampleEntity> {
        val list = mutableListOf<OperationsSampleEntity>()
        val rand = Random(20260411L)
        val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val now = System.currentTimeMillis()
        val faultReasons = listOf(
            "Reader retry at peak hour",
            "Blocked card presentation declined",
            "Expired QR ticket rejected",
            "Double entry attempt prevented",
            "Insufficient exit balance hold"
        )
        for (offset in 6 downTo 0) {
            val dateKey = fmt.format(Date(now - offset * 86_400_000L))
            for (station in PutrajayaStations.all) {
                val major = station.zone == "City Centre" || station.code in setOf("PY01", "PY04", "PY29", "PY34", "PY41")
                val entries = (if (major) 420 else 160) + rand.nextInt(if (major) 250 else 110)
                val exits = (entries + rand.nextInt(41) - 20).coerceAtLeast(0)
                val revenueSen = ((entries + exits) / 2) * (if (major) 285 else 235)
                val faults = if (rand.nextFloat() > 0.72f) 1 else 0
                val detail = if (faults > 0) faultReasons[rand.nextInt(faultReasons.size)] else ""
                list.add(
                    OperationsSampleEntity(
                        id = "sample_${dateKey}_${station.code}",
                        dateKey = dateKey,
                        stationCode = station.code,
                        entries = entries,
                        exits = exits,
                        revenueSen = revenueSen,
                        faults = faults,
                        faultDetail = detail
                    )
                )
            }
        }
        return list
    }
}
