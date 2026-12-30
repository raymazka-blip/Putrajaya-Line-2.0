package com.putrajayaline.transit

import com.putrajayaline.transit.domain.FareType
import com.putrajayaline.transit.domain.GateDirection
import com.putrajayaline.transit.domain.OpenPaymentProfile
import com.putrajayaline.transit.domain.PutrajayaStations
import com.putrajayaline.transit.domain.QrTicket
import com.putrajayaline.transit.domain.QrTicketPayload
import com.putrajayaline.transit.domain.TicketStatus
import com.putrajayaline.transit.domain.TransitCard
import com.putrajayaline.transit.domain.TransitRules
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TransitRulesTest {

    private fun sampleCard(
        balanceSen: Int = 1500,
        lastKnownBalanceSen: Int = balanceSen,
        isBlocked: Boolean = false,
        isActiveJourney: Boolean = false,
        entryStationCode: String? = null,
        uid: String = "A1B2C3D4"
    ) = TransitCard(
        id = "c1",
        uid = uid,
        label = "Test Card",
        type = "virtual",
        balanceSen = balanceSen,
        lastKnownBalanceSen = lastKnownBalanceSen,
        isBlocked = isBlocked,
        isActiveJourney = isActiveJourney,
        entryStationCode = entryStationCode,
        entryTimeMs = null,
        createdAtMs = 1000L
    )

    private fun sampleTicket(
        status: TicketStatus = TicketStatus.ACTIVE,
        expiresAtMs: Long = 10_000_000L
    ) = QrTicket(
        id = "PYT-1",
        payload = QrTicketPayload(
            ticketId = "PYT-1",
            originCode = "PY01",
            destinationCode = "PY21",
            fareType = FareType.CARD,
            fareSen = 405,
            issuedAtMs = 1000L,
            expiresAtMs = expiresAtMs,
            nonce = "n1"
        ),
        signatureHex = "abcd1234",
        status = status,
        entryStationCode = null,
        entryTimeMs = null,
        exitStationCode = null,
        exitTimeMs = null,
        source = "app",
        transactionUuid = "uuid-t1"
    )

    @Test
    fun stationsCountAndIntentionalGaps() {
        assertEquals(36, PutrajayaStations.all.size)
        assertEquals("PY01", PutrajayaStations.all.first().code)
        assertEquals("PY03", PutrajayaStations.all[1].code)
        assertEquals("PY41", PutrajayaStations.all.last().code)
        assertTrue(PutrajayaStations.search("ZZZ").isEmpty())
        assertEquals("Persiaran KLCC", PutrajayaStations.search("py21").first().name)
    }

    @Test
    fun fareUsesListPositionNotCodeAndCapsAt600() {
        // PY01 (idx 0) -> PY03 (idx 1): n = 1 -> 135 sen (not 150)
        val gapFare = TransitRules.calculateFare("PY01", "PY03", FareType.CARD)
        assertNotNull(gapFare)
        assertEquals(1, gapFare!!.stops)
        assertEquals(135, gapFare.cardFareSen)
        assertEquals(140, gapFare.cashFareSen)
        assertEquals(67, gapFare.concessionFareSen)

        assertEquals(600, TransitRules.calculateDemoFareSen(0, 35))
        assertEquals(600, TransitRules.calculateDemoFareSen(0, 32))
        assertEquals("RM 223,734.31", TransitRules.formatSen(22373431))
    }

    @Test
    fun sameStationRules() {
        assertFalse(TransitRules.canPurchaseTicket("PY21", "PY21").first)
        assertTrue(TransitRules.canPurchaseTicket("PY21", "PY23").first)
        assertEquals(120, TransitRules.calculateGateExitFareSen("PY21", "PY21"))
    }

    @Test
    fun gateRejectsUnknownLowBalanceDoubleEntryAndBlockedOffline() {
        val unknown = TransitRules.evaluateCardGate(null, emptySet(), GateDirection.ENTRY, "PY01", false, "u1", emptySet())
        assertFalse(unknown.isOpen)

        val low = TransitRules.evaluateCardGate(sampleCard(balanceSen = 499), emptySet(), GateDirection.ENTRY, "PY01", false, "u2", emptySet())
        assertFalse(low.isOpen)
        assertTrue(low.suggestTopUp)

        val dbl = TransitRules.evaluateCardGate(sampleCard(isActiveJourney = true, entryStationCode = "PY01"), emptySet(), GateDirection.ENTRY, "PY03", false, "u3", emptySet())
        assertFalse(dbl.isOpen)

        val blocked = TransitRules.evaluateCardGate(sampleCard(uid = "BAD99999"), setOf("BAD99999"), GateDirection.ENTRY, "PY01", true, "u4", emptySet())
        assertFalse(blocked.isOpen)
    }

    @Test
    fun gateExitChecksEntryInsufficientFundsAndUuidIdempotency() {
        val noEntry = TransitRules.evaluateCardGate(sampleCard(), emptySet(), GateDirection.EXIT, "PY21", false, "u5", emptySet())
        assertFalse(noEntry.isOpen)

        val short = TransitRules.evaluateCardGate(sampleCard(balanceSen = 500, isActiveJourney = true, entryStationCode = "PY01"), emptySet(), GateDirection.EXIT, "PY41", false, "u6", emptySet())
        assertFalse(short.isOpen)
        assertEquals(500, short.balanceAfterSen)

        val ok = TransitRules.evaluateCardGate(sampleCard(balanceSen = 500, isActiveJourney = true, entryStationCode = "PY01"), emptySet(), GateDirection.EXIT, "PY03", false, "u7", emptySet())
        assertTrue(ok.isOpen)
        assertEquals(135, ok.fareSen)
        assertEquals(365, ok.balanceAfterSen)

        val dup = TransitRules.evaluateCardGate(sampleCard(balanceSen = 365, isActiveJourney = true, entryStationCode = "PY01"), emptySet(), GateDirection.EXIT, "PY03", false, "u7", setOf("u7"))
        assertTrue(dup.isOpen)
        assertEquals(0, dup.fareSen)
    }

    @Test
    fun qrRejectsAlteredExpiredAndReused() {
        assertTrue(TransitRules.evaluateQrGate(sampleTicket(), true, GateDirection.ENTRY, "PY01", 2000L).isOpen)
        assertFalse(TransitRules.evaluateQrGate(sampleTicket(), false, GateDirection.ENTRY, "PY01", 2000L).isOpen)
        assertFalse(TransitRules.evaluateQrGate(sampleTicket(expiresAtMs = 1500L), true, GateDirection.ENTRY, "PY01", 2000L).isOpen)
        assertFalse(TransitRules.evaluateQrGate(sampleTicket(status = TicketStatus.USED), true, GateDirection.ENTRY, "PY01", 2000L).isOpen)
    }

    @Test
    fun openPaymentDeclineAndKioskChangeAndIsoDep() {
        val declined = TransitRules.evaluateOpenPaymentGate(
            OpenPaymentProfile(enabled = true, simulateDecline = true, isActiveJourney = true, entryStationCode = "PY01"),
            GateDirection.EXIT,
            "PY21"
        )
        assertFalse(declined.isOpen)
        assertTrue(declined.suggestFallback)

        val (change, items) = TransitRules.calculateKioskChange(1000, 140)
        assertEquals(860, change)
        assertEquals("RM 5", items[0].label)
        assertEquals(1, items[0].count)

        val select = TransitRules.buildIsoDepSelectApdu()
        assertEquals("00A4040007F0010203040506", select)
        val hce = TransitRules.handleIsoDepCommand(select, "A1B2C3D4", true)
        assertTrue(hce.first)
        assertTrue(hce.second.endsWith("9000"))
    }
}
