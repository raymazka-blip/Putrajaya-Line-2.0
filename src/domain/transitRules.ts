import { getStationIndex } from './stations';
import type {
  FareType,
  GateDirection,
  GateEvaluationResult,
  KioskChangeBreakdown,
  OpenPaymentProfile,
  QrTicket,
  QrTicketPayload,
  TransitCard,
} from './types';

export const MIN_ENTRY_BALANCE_SEN = 500;
export const SAME_STATION_EXIT_FARE_SEN = 120;
export const MAX_DEMO_FARE_SEN = 600;
export const BASE_DEMO_FARE_SEN = 120;
export const PER_STOP_FARE_SEN = 15;
export const QR_TICKET_VALIDITY_MS = 2 * 60 * 60 * 1000; // 2 hours
export const KIOSK_INACTIVITY_TIMEOUT_SECONDS = 30;
export const HCE_AID_HEX = 'F0010203040506';

export const MYR_DENOMINATIONS: readonly { sen: number; label: string; kind: 'coin' | 'note' }[] = [
  { sen: 2000, label: 'RM 20', kind: 'note' },
  { sen: 1000, label: 'RM 10', kind: 'note' },
  { sen: 500, label: 'RM 5', kind: 'note' },
  { sen: 100, label: 'RM 1', kind: 'note' },
  { sen: 50, label: '50 sen', kind: 'coin' },
  { sen: 20, label: '20 sen', kind: 'coin' },
  { sen: 10, label: '10 sen', kind: 'coin' },
];

/**
 * Formats an integer sen value as Malaysian Ringgit (e.g. 120 -> "RM 1.20").
 */
export function formatSen(sen: number): string {
  const safe = Number.isFinite(sen) ? Math.round(sen) : 0;
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const rm = Math.floor(abs / 100);
  const cents = abs % 100;
  const rmFormatted = rm.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}RM ${rmFormatted}.${cents.toString().padStart(2, '0')}`;
}

/**
 * Demo fare formula: min(120 + 15 * n, 600) sen,
 * where n is the absolute difference in station LIST POSITION (not station code).
 */
export function calculateDemoFareSen(originIndex: number, destinationIndex: number): number {
  const n = Math.abs(originIndex - destinationIndex);
  return Math.min(BASE_DEMO_FARE_SEN + PER_STOP_FARE_SEN * n, MAX_DEMO_FARE_SEN);
}

/**
 * Computes fare in integer sen by fare type:
 * - card: demo fare
 * - cash: card fare rounded UP to the next 10 sen
 * - concession: card fare / 2 (integer floor division)
 */
export function applyFareType(cardFareSen: number, fareType: FareType): number {
  if (fareType === 'cash') {
    return Math.ceil(cardFareSen / 10) * 10;
  }
  if (fareType === 'concession') {
    return Math.floor(cardFareSen / 2);
  }
  return cardFareSen;
}

export function canPurchaseTicket(originCode: string, destinationCode: string): {
  allowed: boolean;
  reason?: string;
} {
  const originIndex = getStationIndex(originCode);
  const destIndex = getStationIndex(destinationCode);
  if (originIndex < 0 || destIndex < 0) {
    return { allowed: false, reason: 'Please select valid Putrajaya Line stations.' };
  }
  if (originCode === destinationCode) {
    return { allowed: false, reason: 'Origin and destination cannot be the same station.' };
  }
  return { allowed: true };
}

export function calculateFareByStationCodes(
  originCode: string,
  destinationCode: string,
  fareType: FareType
): {
  stops: number;
  cardFareSen: number;
  cashFareSen: number;
  concessionFareSen: number;
  selectedFareSen: number;
} | null {
  const originIndex = getStationIndex(originCode);
  const destIndex = getStationIndex(destinationCode);
  if (originIndex < 0 || destIndex < 0) return null;

  const stops = Math.abs(originIndex - destIndex);
  const cardFareSen = calculateDemoFareSen(originIndex, destIndex);
  const cashFareSen = applyFareType(cardFareSen, 'cash');
  const concessionFareSen = applyFareType(cardFareSen, 'concession');
  const selectedFareSen = applyFareType(cardFareSen, fareType);

  return {
    stops,
    cardFareSen,
    cashFareSen,
    concessionFareSen,
    selectedFareSen,
  };
}

/**
 * Exit fare for card or open payment gate taps.
 * Same-station exit always costs 120 sen.
 */
export function calculateGateExitFareSen(entryStationCode: string, exitStationCode: string): number {
  if (entryStationCode === exitStationCode) {
    return SAME_STATION_EXIT_FARE_SEN;
  }
  const originIndex = getStationIndex(entryStationCode);
  const destIndex = getStationIndex(exitStationCode);
  if (originIndex < 0 || destIndex < 0) {
    return SAME_STATION_EXIT_FARE_SEN;
  }
  return calculateDemoFareSen(originIndex, destIndex);
}

/**
 * Checks whether a transaction UUID has already been processed (idempotency guard).
 */
export function isDuplicateTransaction(existingUuids: ReadonlySet<string>, uuid: string): boolean {
  return existingUuids.has(uuid);
}

/**
 * Evaluates a smart card / NFC tag / phone card (HCE) tap at a gate.
 */
export function evaluateGateCardAccess(params: {
  card: TransitCard | undefined;
  blockedCardUids: ReadonlySet<string>;
  direction: GateDirection;
  stationCode: string;
  isOffline: boolean;
  transactionUuid: string;
  processedUuids: ReadonlySet<string>;
}): GateEvaluationResult {
  const { card, blockedCardUids, direction, stationCode, isOffline, transactionUuid, processedUuids } = params;

  if (!card) {
    return {
      outcome: 'closed',
      reason: 'Unknown card. Please register this card or buy a single-journey ticket.',
      fareSen: 0,
      balanceAfterSen: null,
      isFault: true,
    };
  }

  if (card.isBlocked || blockedCardUids.has(card.uid)) {
    return {
      outcome: 'closed',
      reason: isOffline
        ? 'Card is on the offline blocked list. Please visit the counter.'
        : 'Card is blocked. Please contact station staff.',
      fareSen: 0,
      balanceAfterSen: isOffline ? card.lastKnownBalanceSen : card.balanceSen,
      isFault: true,
    };
  }

  const effectiveBalanceSen = isOffline ? card.lastKnownBalanceSen : card.balanceSen;

  if (isDuplicateTransaction(processedUuids, transactionUuid)) {
    return {
      outcome: 'open',
      reason: 'Duplicate tap ignored. No additional fare charged.',
      fareSen: 0,
      balanceAfterSen: effectiveBalanceSen,
    };
  }

  if (direction === 'entry') {
    if (card.isActiveJourney) {
      return {
        outcome: 'closed',
        reason: `Already tapped in at ${card.entryStationCode ?? 'another station'}. Please exit first.`,
        fareSen: 0,
        balanceAfterSen: effectiveBalanceSen,
        isFault: true,
      };
    }

    if (effectiveBalanceSen < MIN_ENTRY_BALANCE_SEN) {
      return {
        outcome: 'closed',
        reason: `Minimum RM 5.00 required for entry (balance: ${formatSen(effectiveBalanceSen)}). Please top up.`,
        fareSen: 0,
        balanceAfterSen: effectiveBalanceSen,
        suggestTopUp: true,
      };
    }

    return {
      outcome: 'open',
      reason: isOffline
        ? `Offline entry approved using last known balance (${formatSen(effectiveBalanceSen)}).`
        : `Welcome aboard. Balance ${formatSen(effectiveBalanceSen)}.`,
      fareSen: 0,
      balanceAfterSen: effectiveBalanceSen,
    };
  }

  // Exit flow
  if (!card.isActiveJourney || !card.entryStationCode) {
    return {
      outcome: 'closed',
      reason: 'No entry record found for this card. Please see station staff.',
      fareSen: 0,
      balanceAfterSen: effectiveBalanceSen,
      isFault: true,
    };
  }

  const fareSen = calculateGateExitFareSen(card.entryStationCode, stationCode);
  if (fareSen > effectiveBalanceSen) {
    return {
      outcome: 'closed',
      reason: `Exit fare ${formatSen(fareSen)} exceeds balance ${formatSen(effectiveBalanceSen)}. Please top up.`,
      fareSen,
      balanceAfterSen: effectiveBalanceSen,
      suggestTopUp: true,
    };
  }

  const nextBalance = Math.max(0, effectiveBalanceSen - fareSen);
  const sameStationNote =
    card.entryStationCode === stationCode ? ' (same-station exit fee)' : '';

  return {
    outcome: 'open',
    reason: `Journey complete${sameStationNote}. Fare ${formatSen(fareSen)} deducted.`,
    fareSen,
    balanceAfterSen: nextBalance,
  };
}

/**
 * Evaluates an account-based Open Payment token tap at a gate.
 * Fare is charged only at exit. Declines prompt fallback to Card or QR.
 */
export function evaluateGateOpenPaymentAccess(params: {
  profile: OpenPaymentProfile;
  direction: GateDirection;
  stationCode: string;
}): GateEvaluationResult {
  const { profile, direction, stationCode } = params;

  if (!profile.enabled) {
    return {
      outcome: 'closed',
      reason: 'Open payment is turned off in Account. Use your transit card or a QR ticket.',
      fareSen: 0,
      balanceAfterSen: null,
      suggestFallback: true,
      isFault: true,
    };
  }

  if (direction === 'entry') {
    if (profile.isActiveJourney) {
      return {
        outcome: 'closed',
        reason: `Open payment already entered at ${profile.entryStationCode ?? 'another station'}.`,
        fareSen: 0,
        balanceAfterSen: null,
        isFault: true,
      };
    }

    if (profile.simulateDecline) {
      return {
        outcome: 'closed',
        reason: 'Payment token declined during pre-check. Please use your card or buy a QR ticket.',
        fareSen: 0,
        balanceAfterSen: null,
        suggestFallback: true,
        isFault: true,
      };
    }

    return {
      outcome: 'open',
      reason: `Open payment authorised (${profile.maskedLabel}). Fare will be charged at exit.`,
      fareSen: 0,
      balanceAfterSen: null,
    };
  }

  // Exit flow
  if (!profile.isActiveJourney || !profile.entryStationCode) {
    return {
      outcome: 'closed',
      reason: 'No open payment entry found. Please see station staff.',
      fareSen: 0,
      balanceAfterSen: null,
      isFault: true,
    };
  }

  const fareSen = calculateGateExitFareSen(profile.entryStationCode, stationCode);
  if (profile.simulateDecline) {
    return {
      outcome: 'closed',
      reason: `Charge of ${formatSen(fareSen)} declined by issuer. Fallback to Card or QR ticket.`,
      fareSen,
      balanceAfterSen: null,
      suggestFallback: true,
      isFault: true,
    };
  }

  return {
    outcome: 'open',
    reason: `Open payment charged ${formatSen(fareSen)} (${profile.maskedLabel}).`,
    fareSen,
    balanceAfterSen: null,
  };
}

export function isTicketExpired(ticket: Pick<QrTicket, 'payload'>, nowMs: number): boolean {
  return nowMs > ticket.payload.expiresAtMs;
}

export function getDisplayTicketStatus(
  ticket: QrTicket,
  nowMs: number
): 'active' | 'in_transit' | 'used' | 'expired' {
  if (ticket.status === 'used') return 'used';
  if (ticket.status === 'in_transit') return 'in_transit';
  if (isTicketExpired(ticket, nowMs)) return 'expired';
  return 'active';
}

/**
 * Evaluates a signed QR ticket at a gate after ECDSA signature verification.
 */
export function evaluateGateQrAccess(params: {
  ticket: QrTicket | undefined;
  signatureValid: boolean;
  direction: GateDirection;
  stationCode: string;
  nowMs: number;
}): GateEvaluationResult {
  const { ticket, signatureValid, direction, stationCode, nowMs } = params;

  if (!ticket) {
    return {
      outcome: 'closed',
      reason: 'Ticket not recognised. Please scan a valid Putrajaya Line QR ticket.',
      fareSen: 0,
      balanceAfterSen: null,
      isFault: true,
    };
  }

  if (!signatureValid) {
    return {
      outcome: 'closed',
      reason: 'Ticket signature failed verification (altered or forged QR code).',
      fareSen: 0,
      balanceAfterSen: null,
      isFault: true,
    };
  }

  if (ticket.status === 'used') {
    return {
      outcome: 'closed',
      reason: 'Ticket has already been used.',
      fareSen: 0,
      balanceAfterSen: null,
      isFault: true,
    };
  }

  if (ticket.status === 'active' && isTicketExpired(ticket, nowMs)) {
    return {
      outcome: 'closed',
      reason: 'Ticket has expired. Please purchase a new ticket.',
      fareSen: 0,
      balanceAfterSen: null,
      isFault: true,
    };
  }

  if (direction === 'entry') {
    if (ticket.status === 'in_transit') {
      return {
        outcome: 'closed',
        reason: 'Ticket already used for entry. Please proceed to the exit gate.',
        fareSen: 0,
        balanceAfterSen: null,
        isFault: true,
      };
    }

    if (ticket.payload.originCode !== stationCode) {
      return {
        outcome: 'closed',
        reason: `This ticket is valid from ${ticket.payload.originCode}, not ${stationCode}.`,
        fareSen: 0,
        balanceAfterSen: null,
        isFault: true,
      };
    }

    return {
      outcome: 'open',
      reason: `QR ticket valid for ${ticket.payload.originCode} to ${ticket.payload.destinationCode}.`,
      fareSen: 0,
      balanceAfterSen: null,
    };
  }

  // Exit flow
  if (ticket.status !== 'in_transit') {
    return {
      outcome: 'closed',
      reason: 'Ticket has not been validated at an entry gate.',
      fareSen: 0,
      balanceAfterSen: null,
      isFault: true,
    };
  }

  if (ticket.payload.destinationCode !== stationCode) {
    return {
      outcome: 'closed',
      reason: `Ticket destination is ${ticket.payload.destinationCode}. Please see station staff.`,
      fareSen: 0,
      balanceAfterSen: null,
      isFault: true,
    };
  }

  return {
    outcome: 'open',
    reason: 'QR ticket redeemed. Thank you for travelling with us.',
    fareSen: ticket.payload.fareSen,
    balanceAfterSen: null,
  };
}

/**
 * Computes greedy Malaysian currency change breakdown in integer sen.
 */
export function calculateKioskChange(insertedSen: number, fareSen: number): {
  changeSen: number;
  breakdown: KioskChangeBreakdown[];
} {
  const changeSen = Math.max(0, insertedSen - fareSen);
  let remaining = changeSen;
  const breakdown: KioskChangeBreakdown[] = [];

  for (const denom of MYR_DENOMINATIONS) {
    if (remaining >= denom.sen) {
      const count = Math.floor(remaining / denom.sen);
      remaining -= count * denom.sen;
      breakdown.push({
        denominationSen: denom.sen,
        label: denom.label,
        count,
      });
    }
  }

  return { changeSen, breakdown };
}

/**
 * Canonical string representation of a QR ticket payload for deterministic ECDSA signing.
 */
export function serializeQrPayload(payload: QrTicketPayload): string {
  return [
    'PYLINE-QR-V1',
    payload.ticketId,
    payload.originCode,
    payload.destinationCode,
    payload.fareType,
    String(payload.fareSen),
    String(payload.issuedAtMs),
    String(payload.expiresAtMs),
    payload.nonce,
  ].join('|');
}

/**
 * Builds the standard ISO-DEP SELECT APDU command for Host Card Emulation AID F0010203040506.
 */
export function buildIsoDepSelectApdu(aidHex = HCE_AID_HEX): string {
  const cleanAid = aidHex.replace(/\s+/g, '').toUpperCase();
  const byteLength = (cleanAid.length / 2).toString(16).padStart(2, '0').toUpperCase();
  return `00A40400${byteLength}${cleanAid}`;
}

/**
 * Handles a simulated ISO-DEP SELECT APDU command for phone card emulation.
 * Returns card UID bytes + status word 9000 on AID match, or 6A82 (File not found).
 */
export function handleIsoDepCommand(
  apduHex: string,
  cardUid: string,
  hceEnabled: boolean
): {
  responseHex: string;
  statusWord: string;
  ok: boolean;
  message: string;
} {
  const normalized = apduHex.replace(/\s+/g, '').toUpperCase();
  const expected = buildIsoDepSelectApdu(HCE_AID_HEX);

  if (!hceEnabled) {
    return {
      responseHex: '6985',
      statusWord: '6985',
      ok: false,
      message: 'Phone card emulation is turned off.',
    };
  }

  if (normalized === expected) {
    const uidHex = cardUid.replace(/[^A-Fa-f0-9]/g, '').toUpperCase().padEnd(8, '0').slice(0, 8);
    return {
      responseHex: `${uidHex}9000`,
      statusWord: '9000',
      ok: true,
      message: 'Phone card selected (SW 9000).',
    };
  }

  return {
    responseHex: '6A82',
    statusWord: '6A82',
    ok: false,
    message: 'Application ID not recognised (SW 6A82).',
  };
}
