import test from 'node:test';
import assert from 'node:assert/strict';
import { PUTRAJAYA_STATIONS, filterStations } from './stations';
import {
  HCE_AID_HEX,
  MIN_ENTRY_BALANCE_SEN,
  SAME_STATION_EXIT_FARE_SEN,
  applyFareType,
  buildIsoDepSelectApdu,
  calculateDemoFareSen,
  calculateFareByStationCodes,
  calculateGateExitFareSen,
  calculateKioskChange,
  canPurchaseTicket,
  evaluateGateCardAccess,
  evaluateGateOpenPaymentAccess,
  evaluateGateQrAccess,
  formatSen,
  handleIsoDepCommand,
} from './transitRules';
import type { OpenPaymentProfile, QrTicket, TransitCard } from './types';

function makeCard(overrides: Partial<TransitCard> = {}): TransitCard {
  return {
    id: 'card-1',
    uid: 'A1B2C3D4',
    label: 'Primary Card',
    type: 'virtual',
    balanceSen: 1500,
    lastKnownBalanceSen: 1500,
    isBlocked: false,
    isActiveJourney: false,
    entryStationCode: null,
    entryTimeMs: null,
    createdAtMs: 1000,
    ...overrides,
  };
}

function makeTicket(overrides: Partial<QrTicket> = {}): QrTicket {
  return {
    id: 'tkt-1',
    payload: {
      ticketId: 'tkt-1',
      originCode: 'PY01',
      destinationCode: 'PY21',
      fareType: 'card',
      fareSen: 405,
      issuedAtMs: 1000,
      expiresAtMs: 1000 + 7200_000,
      nonce: 'abc123',
    },
    signatureHex: 'deadbeef',
    status: 'active',
    entryStationCode: null,
    entryTimeMs: null,
    exitStationCode: null,
    exitTimeMs: null,
    source: 'app',
    transactionUuid: 'uuid-tkt-1',
    ...overrides,
  };
}

function makeOpenPayment(overrides: Partial<OpenPaymentProfile> = {}): OpenPaymentProfile {
  return {
    enabled: true,
    tokenId: 'tok_demo_01',
    maskedLabel: 'Token •••• 4821',
    simulateDecline: false,
    isActiveJourney: false,
    entryStationCode: null,
    entryTimeMs: null,
    lastChargedFareSen: null,
    lastStatusMessage: null,
    ...overrides,
  };
}

test('exact 36 Putrajaya Line stations with intentional code gaps preserved', () => {
  assert.equal(PUTRAJAYA_STATIONS.length, 36);
  assert.equal(PUTRAJAYA_STATIONS[0].code, 'PY01');
  assert.equal(PUTRAJAYA_STATIONS[0].name, 'Kwasa Damansara');
  assert.equal(PUTRAJAYA_STATIONS[1].code, 'PY03');
  assert.equal(PUTRAJAYA_STATIONS[35].code, 'PY41');
  assert.equal(PUTRAJAYA_STATIONS[35].name, 'Putrajaya Sentral');
  assert.equal(filterStations('ZZZ').length, 0);
  assert.equal(filterStations('py21')[0].name, 'Persiaran KLCC');
});

test('fare calculation uses list position (not station code) and caps at 600 sen', () => {
  // PY01 (index 0) -> PY03 (index 1): n = 1 -> 135 sen (NOT n = 2 -> 150)
  const gapFare = calculateFareByStationCodes('PY01', 'PY03', 'card');
  assert.ok(gapFare);
  assert.equal(gapFare.stops, 1);
  assert.equal(gapFare.cardFareSen, 135);
  assert.equal(gapFare.cashFareSen, 140); // rounded UP to next 10 sen
  assert.equal(gapFare.concessionFareSen, 67); // integer half

  // PY24 (index 22) -> PY27 (index 23): n = 1 -> 135 sen (NOT n = 3)
  const gapFare2 = calculateFareByStationCodes('PY24', 'PY27', 'card');
  assert.equal(gapFare2?.cardFareSen, 135);

  // Max cap
  assert.equal(calculateDemoFareSen(0, 35), 600);
  assert.equal(calculateDemoFareSen(0, 32), 600);
  assert.equal(calculateDemoFareSen(5, 5), 120);

  // Cash rounding
  assert.equal(applyFareType(120, 'cash'), 120);
  assert.equal(applyFareType(135, 'cash'), 140);
  assert.equal(applyFareType(150, 'cash'), 150);

  // Money formatting
  assert.equal(formatSen(120), 'RM 1.20');
  assert.equal(formatSen(500), 'RM 5.00');
  assert.equal(formatSen(0), 'RM 0.00');
  assert.equal(formatSen(22373431), 'RM 223,734.31');
});

test('same station ticket purchase is rejected; same station exit costs 120 sen', () => {
  assert.equal(canPurchaseTicket('PY21', 'PY21').allowed, false);
  assert.equal(canPurchaseTicket('PY21', 'PY23').allowed, true);
  assert.equal(calculateGateExitFareSen('PY21', 'PY21'), SAME_STATION_EXIT_FARE_SEN);
  assert.equal(SAME_STATION_EXIT_FARE_SEN, 120);
});

test('gate entry requires 500 sen and rejects double entry, unknown card, and blocked card', () => {
  const emptySet = new Set<string>();

  // Unknown card
  const unknown = evaluateGateCardAccess({
    card: undefined,
    blockedCardUids: emptySet,
    direction: 'entry',
    stationCode: 'PY01',
    isOffline: false,
    transactionUuid: 'u1',
    processedUuids: emptySet,
  });
  assert.equal(unknown.outcome, 'closed');

  // Below minimum 500 sen
  const lowBalance = evaluateGateCardAccess({
    card: makeCard({ balanceSen: MIN_ENTRY_BALANCE_SEN - 1 }),
    blockedCardUids: emptySet,
    direction: 'entry',
    stationCode: 'PY01',
    isOffline: false,
    transactionUuid: 'u2',
    processedUuids: emptySet,
  });
  assert.equal(lowBalance.outcome, 'closed');
  assert.equal(lowBalance.suggestTopUp, true);

  // Double entry
  const doubleEntry = evaluateGateCardAccess({
    card: makeCard({ isActiveJourney: true, entryStationCode: 'PY01' }),
    blockedCardUids: emptySet,
    direction: 'entry',
    stationCode: 'PY03',
    isOffline: false,
    transactionUuid: 'u3',
    processedUuids: emptySet,
  });
  assert.equal(doubleEntry.outcome, 'closed');

  // Blocked card in offline mode
  const blockedOffline = evaluateGateCardAccess({
    card: makeCard({ uid: 'BAD12345', isBlocked: false }),
    blockedCardUids: new Set(['BAD12345']),
    direction: 'entry',
    stationCode: 'PY01',
    isOffline: true,
    transactionUuid: 'u4',
    processedUuids: emptySet,
  });
  assert.equal(blockedOffline.outcome, 'closed');
});

test('gate exit enforces entry record, prevents negative balance, and honors UUID idempotency', () => {
  const emptySet = new Set<string>();

  // Exit without entry
  const noEntry = evaluateGateCardAccess({
    card: makeCard({ isActiveJourney: false }),
    blockedCardUids: emptySet,
    direction: 'exit',
    stationCode: 'PY21',
    isOffline: false,
    transactionUuid: 'u5',
    processedUuids: emptySet,
  });
  assert.equal(noEntry.outcome, 'closed');

  // Insufficient balance for exit fare (PY01 -> PY41 = 600 sen, balance = 500 sen)
  const shortExit = evaluateGateCardAccess({
    card: makeCard({ balanceSen: 500, lastKnownBalanceSen: 500, isActiveJourney: true, entryStationCode: 'PY01' }),
    blockedCardUids: emptySet,
    direction: 'exit',
    stationCode: 'PY41',
    isOffline: false,
    transactionUuid: 'u6',
    processedUuids: emptySet,
  });
  assert.equal(shortExit.outcome, 'closed');
  assert.equal(shortExit.suggestTopUp, true);
  assert.equal(shortExit.balanceAfterSen, 500);

  // Valid exit (PY01 -> PY03 = 135 sen)
  const validExit = evaluateGateCardAccess({
    card: makeCard({ balanceSen: 500, isActiveJourney: true, entryStationCode: 'PY01' }),
    blockedCardUids: emptySet,
    direction: 'exit',
    stationCode: 'PY03',
    isOffline: false,
    transactionUuid: 'u7',
    processedUuids: emptySet,
  });
  assert.equal(validExit.outcome, 'open');
  assert.equal(validExit.fareSen, 135);
  assert.equal(validExit.balanceAfterSen, 365);

  // Duplicate UUID never charges twice
  const dupExit = evaluateGateCardAccess({
    card: makeCard({ balanceSen: 365, isActiveJourney: true, entryStationCode: 'PY01' }),
    blockedCardUids: emptySet,
    direction: 'exit',
    stationCode: 'PY03',
    isOffline: false,
    transactionUuid: 'u7',
    processedUuids: new Set(['u7']),
  });
  assert.equal(dupExit.outcome, 'open');
  assert.equal(dupExit.fareSen, 0);
  assert.equal(dupExit.balanceAfterSen, 365);
});

test('QR ticket rejects altered, expired, and reused tickets', () => {
  const valid = evaluateGateQrAccess({
    ticket: makeTicket(),
    signatureValid: true,
    direction: 'entry',
    stationCode: 'PY01',
    nowMs: 2000,
  });
  assert.equal(valid.outcome, 'open');

  const altered = evaluateGateQrAccess({
    ticket: makeTicket(),
    signatureValid: false,
    direction: 'entry',
    stationCode: 'PY01',
    nowMs: 2000,
  });
  assert.equal(altered.outcome, 'closed');

  const expired = evaluateGateQrAccess({
    ticket: makeTicket(),
    signatureValid: true,
    direction: 'entry',
    stationCode: 'PY01',
    nowMs: 1000 + 8000_000,
  });
  assert.equal(expired.outcome, 'closed');

  const reused = evaluateGateQrAccess({
    ticket: makeTicket({ status: 'used' }),
    signatureValid: true,
    direction: 'entry',
    stationCode: 'PY01',
    nowMs: 2000,
  });
  assert.equal(reused.outcome, 'closed');
});

test('open payment charges at exit and handles declines with fallback suggestion', () => {
  const entryOk = evaluateGateOpenPaymentAccess({
    profile: makeOpenPayment(),
    direction: 'entry',
    stationCode: 'PY01',
  });
  assert.equal(entryOk.outcome, 'open');
  assert.equal(entryOk.fareSen, 0);

  const exitDeclined = evaluateGateOpenPaymentAccess({
    profile: makeOpenPayment({ isActiveJourney: true, entryStationCode: 'PY01', simulateDecline: true }),
    direction: 'exit',
    stationCode: 'PY21',
  });
  assert.equal(exitDeclined.outcome, 'closed');
  assert.equal(exitDeclined.suggestFallback, true);
  assert.equal(exitDeclined.fareSen, 405);
});

test('kiosk change breakdown returns exact MYR denominations', () => {
  const result = calculateKioskChange(1000, 140);
  assert.equal(result.changeSen, 860);
  assert.deepEqual(
    result.breakdown.map((b) => [b.label, b.count]),
    [
      ['RM 5', 1],
      ['RM 1', 3],
      ['50 sen', 1],
      ['10 sen', 1],
    ]
  );
});

test('IsoDep HCE SELECT returns status word 9000 for AID F0010203040506', () => {
  const apdu = buildIsoDepSelectApdu(HCE_AID_HEX);
  assert.equal(apdu, '00A4040007F0010203040506');
  const res = handleIsoDepCommand(apdu, 'A1B2C3D4', true);
  assert.equal(res.ok, true);
  assert.equal(res.statusWord, '9000');

  const disabled = handleIsoDepCommand(apdu, 'A1B2C3D4', false);
  assert.equal(disabled.ok, false);
});
