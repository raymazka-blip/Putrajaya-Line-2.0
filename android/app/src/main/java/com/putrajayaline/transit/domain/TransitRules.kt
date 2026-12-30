package com.putrajayaline.transit.domain

import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.min

/**
 * Pure Kotlin business rules for MRT Putrajaya Line fare calculation,
 * gate validation, QR expiry, kiosk change, and IsoDep HCE SELECT handling.
 */
object TransitRules {
    const val BASE_FARE_SEN = 120
    const val PER_STOP_SEN = 15
    const val MAX_FARE_SEN = 600
    const val MIN_ENTRY_BALANCE_SEN = 500
    const val SAME_STATION_EXIT_SEN = 120
    const val QR_VALIDITY_MS = 2L * 60L * 60L * 1000L
    const val KIOSK_TIMEOUT_SECONDS = 30
    const val HCE_AID_HEX = "F0010203040506"

    data class Denomination(val sen: Int, val label: String, val isNote: Boolean)

    val MYR_DENOMINATIONS: List<Denomination> = listOf(
        Denomination(2000, "RM 20", true),
        Denomination(1000, "RM 10", true),
        Denomination(500, "RM 5", true),
        Denomination(100, "RM 1", true),
        Denomination(50, "50 sen", false),
        Denomination(20, "20 sen", false),
        Denomination(10, "10 sen", false)
    )

    fun formatSen(sen: Int): String {
        val negative = sen < 0
        val absSen = abs(sen)
        val rm = absSen / 100
        val rem = absSen % 100
        val rmStr = rm.toString().reversed().chunked(3).joinToString(",").reversed()
        val sign = if (negative) "-" else ""
        return "${sign}RM $rmStr.${rem.toString().padStart(2, '0')}"
    }

    /**
     * Demo fare = min(120 + 15 * n, 600) sen where n is difference in LIST POSITION,
     * never the numeric station code.
     */
    fun calculateDemoFareSen(originIndex: Int, destinationIndex: Int): Int {
        val n = abs(originIndex - destinationIndex)
        return min(BASE_FARE_SEN + PER_STOP_SEN * n, MAX_FARE_SEN)
    }

    fun applyFareType(cardFareSen: Int, fareType: FareType): Int {
        return when (fareType) {
            FareType.CARD -> cardFareSen
            FareType.CASH -> (ceil(cardFareSen / 10.0).toInt()) * 10
            FareType.CONCESSION -> cardFareSen / 2
        }
    }

    fun canPurchaseTicket(originCode: String, destinationCode: String): Pair<Boolean, String?> {
        val o = PutrajayaStations.indexOf(originCode)
        val d = PutrajayaStations.indexOf(destinationCode)
        if (o < 0 || d < 0) return false to "Please select valid Putrajaya Line stations."
        if (originCode.equals(destinationCode, ignoreCase = true)) {
            return false to "Origin and destination cannot be the same station."
        }
        return true to null
    }

    fun calculateFare(originCode: String, destinationCode: String, fareType: FareType): FareBreakdown? {
        val o = PutrajayaStations.indexOf(originCode)
        val d = PutrajayaStations.indexOf(destinationCode)
        if (o < 0 || d < 0) return null
        val stops = abs(o - d)
        val card = calculateDemoFareSen(o, d)
        return FareBreakdown(
            stops = stops,
            cardFareSen = card,
            cashFareSen = applyFareType(card, FareType.CASH),
            concessionFareSen = applyFareType(card, FareType.CONCESSION),
            selectedFareSen = applyFareType(card, fareType)
        )
    }

    fun calculateGateExitFareSen(entryCode: String, exitCode: String): Int {
        if (entryCode.equals(exitCode, ignoreCase = true)) return SAME_STATION_EXIT_SEN
        val o = PutrajayaStations.indexOf(entryCode)
        val d = PutrajayaStations.indexOf(exitCode)
        if (o < 0 || d < 0) return SAME_STATION_EXIT_SEN
        return calculateDemoFareSen(o, d)
    }

    fun evaluateCardGate(
        card: TransitCard?,
        blockedUids: Set<String>,
        direction: GateDirection,
        stationCode: String,
        isOffline: Boolean,
        transactionUuid: String,
        processedUuids: Set<String>
    ): GateDecision {
        if (card == null) {
            return GateDecision(
                isOpen = false,
                reason = "Unknown card. Please register this card or buy a QR ticket.",
                fareSen = 0,
                balanceAfterSen = null
            )
        }
        val effectiveBalance = if (isOffline) card.lastKnownBalanceSen else card.balanceSen
        if (card.isBlocked || blockedUids.contains(card.uid.uppercase())) {
            val msg = if (isOffline) {
                "Card is on the offline blocked list. Please visit the counter."
            } else {
                "Card is blocked. Please contact station staff."
            }
            return GateDecision(false, msg, 0, effectiveBalance)
        }
        if (processedUuids.contains(transactionUuid)) {
            return GateDecision(true, "Duplicate tap ignored. No additional fare charged.", 0, effectiveBalance)
        }

        if (direction == GateDirection.ENTRY) {
            if (card.isActiveJourney) {
                return GateDecision(
                    false,
                    "Already tapped in at ${card.entryStationCode ?: "another station"}. Please exit first.",
                    0,
                    effectiveBalance
                )
            }
            if (effectiveBalance < MIN_ENTRY_BALANCE_SEN) {
                return GateDecision(
                    false,
                    "Minimum RM 5.00 required for entry (balance: ${formatSen(effectiveBalance)}). Please top up.",
                    0,
                    effectiveBalance,
                    suggestTopUp = true
                )
            }
            val msg = if (isOffline) {
                "Offline entry approved using last known balance (${formatSen(effectiveBalance)})."
            } else {
                "Welcome aboard. Balance ${formatSen(effectiveBalance)}."
            }
            return GateDecision(true, msg, 0, effectiveBalance)
        }

        if (!card.isActiveJourney || card.entryStationCode == null) {
            return GateDecision(
                false,
                "No entry record found for this card. Please see station staff.",
                0,
                effectiveBalance
            )
        }

        val fare = calculateGateExitFareSen(card.entryStationCode, stationCode)
        if (fare > effectiveBalance) {
            return GateDecision(
                false,
                "Exit fare ${formatSen(fare)} exceeds balance ${formatSen(effectiveBalance)}. Please top up.",
                fare,
                effectiveBalance,
                suggestTopUp = true
            )
        }
        val nextBalance = (effectiveBalance - fare).coerceAtLeast(0)
        val sameNote = if (card.entryStationCode.equals(stationCode, ignoreCase = true)) {
            " (same-station exit fee)"
        } else {
            ""
        }
        return GateDecision(
            true,
            "Journey complete$sameNote. Fare ${formatSen(fare)} deducted.",
            fare,
            nextBalance
        )
    }

    fun evaluateOpenPaymentGate(
        profile: OpenPaymentProfile,
        direction: GateDirection,
        stationCode: String
    ): GateDecision {
        if (!profile.enabled) {
            return GateDecision(
                false,
                "Open payment is turned off in Account. Use your transit card or a QR ticket.",
                0,
                null,
                suggestFallback = true
            )
        }
        if (direction == GateDirection.ENTRY) {
            if (profile.isActiveJourney) {
                return GateDecision(
                    false,
                    "Open payment already entered at ${profile.entryStationCode ?: "another station"}.",
                    0,
                    null
                )
            }
            if (profile.simulateDecline) {
                return GateDecision(
                    false,
                    "Payment token declined. Please fall back to your card or buy a QR ticket.",
                    0,
                    null,
                    suggestFallback = true
                )
            }
            return GateDecision(
                true,
                "Open payment authorised (${profile.maskedLabel}). Fare charged at exit.",
                0,
                null
            )
        }

        if (!profile.isActiveJourney || profile.entryStationCode == null) {
            return GateDecision(false, "No open payment entry found. Please see station staff.", 0, null)
        }
        val fare = calculateGateExitFareSen(profile.entryStationCode, stationCode)
        if (profile.simulateDecline) {
            return GateDecision(
                false,
                "Charge of ${formatSen(fare)} declined by issuer. Fallback to Card or QR ticket.",
                fare,
                null,
                suggestFallback = true
            )
        }
        return GateDecision(
            true,
            "Open payment charged ${formatSen(fare)} (${profile.maskedLabel}).",
            fare,
            null
        )
    }

    fun displayTicketStatus(ticket: QrTicket, nowMs: Long): TicketStatus {
        return when (ticket.status) {
            TicketStatus.USED -> TicketStatus.USED
            TicketStatus.IN_TRANSIT -> TicketStatus.IN_TRANSIT
            else -> if (nowMs > ticket.payload.expiresAtMs) TicketStatus.EXPIRED else TicketStatus.ACTIVE
        }
    }

    fun evaluateQrGate(
        ticket: QrTicket?,
        signatureValid: Boolean,
        direction: GateDirection,
        stationCode: String,
        nowMs: Long
    ): GateDecision {
        if (ticket == null) {
            return GateDecision(false, "Ticket not recognised.", 0, null)
        }
        if (!signatureValid) {
            return GateDecision(false, "Ticket signature failed verification (altered QR code).", 0, null)
        }
        if (ticket.status == TicketStatus.USED) {
            return GateDecision(false, "Ticket has already been used.", 0, null)
        }
        if (ticket.status == TicketStatus.ACTIVE && nowMs > ticket.payload.expiresAtMs) {
            return GateDecision(false, "Ticket has expired. Please buy a new ticket.", 0, null)
        }

        if (direction == GateDirection.ENTRY) {
            if (ticket.status == TicketStatus.IN_TRANSIT) {
                return GateDecision(false, "Ticket already used for entry.", 0, null)
            }
            if (!ticket.payload.originCode.equals(stationCode, ignoreCase = true)) {
                return GateDecision(
                    false,
                    "This ticket is valid from ${ticket.payload.originCode}, not $stationCode.",
                    0,
                    null
                )
            }
            return GateDecision(
                true,
                "QR ticket valid for ${ticket.payload.originCode} to ${ticket.payload.destinationCode}.",
                0,
                null
            )
        }

        if (ticket.status != TicketStatus.IN_TRANSIT) {
            return GateDecision(false, "Ticket has not been validated at an entry gate.", 0, null)
        }
        if (!ticket.payload.destinationCode.equals(stationCode, ignoreCase = true)) {
            return GateDecision(
                false,
                "Ticket destination is ${ticket.payload.destinationCode}. Please see station staff.",
                0,
                null
            )
        }
        return GateDecision(true, "QR ticket redeemed. Thank you for travelling with us.", ticket.payload.fareSen, null)
    }

    fun calculateKioskChange(insertedSen: Int, fareSen: Int): Pair<Int, List<ChangeItem>> {
        val totalChange = (insertedSen - fareSen).coerceAtLeast(0)
        var remaining = totalChange
        val items = mutableListOf<ChangeItem>()
        for (d in MYR_DENOMINATIONS) {
            if (remaining >= d.sen) {
                val count = remaining / d.sen
                remaining -= count * d.sen
                items.add(ChangeItem(d.sen, d.label, count))
            }
        }
        return totalChange to items
    }

    fun serializeQrPayload(payload: QrTicketPayload): String {
        return listOf(
            "PYLINE-QR-V1",
            payload.ticketId,
            payload.originCode,
            payload.destinationCode,
            payload.fareType.name.lowercase(),
            payload.fareSen.toString(),
            payload.issuedAtMs.toString(),
            payload.expiresAtMs.toString(),
            payload.nonce
        ).joinToString("|")
    }

    fun buildIsoDepSelectApdu(aidHex: String = HCE_AID_HEX): String {
        val clean = aidHex.replace(" ", "").uppercase()
        val lenHex = (clean.length / 2).toString(16).padStart(2, '0').uppercase()
        return "00A40400$lenHex$clean"
    }

    fun handleIsoDepCommand(
        apduHex: String,
        cardUid: String,
        hceEnabled: Boolean
    ): Triple<Boolean, String, String> {
        if (!hceEnabled) return Triple(false, "6985", "Phone card emulation is turned off.")
        val normalized = apduHex.replace(" ", "").uppercase()
        return if (normalized == buildIsoDepSelectApdu()) {
            val uidHex = cardUid.filter { it.isLetterOrDigit() }.uppercase().padEnd(8, '0').take(8)
            Triple(true, "${uidHex}9000", "Phone card selected (SW 9000)")
        } else {
            Triple(false, "6A82", "Application ID not recognised (SW 6A82)")
        }
    }
}
