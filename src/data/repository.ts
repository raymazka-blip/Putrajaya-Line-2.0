import {
  QR_TICKET_VALIDITY_MS,
  calculateFareByStationCodes,
  canPurchaseTicket,
  evaluateGateCardAccess,
  evaluateGateOpenPaymentAccess,
  evaluateGateQrAccess,
  formatSen,
} from '../domain/transitRules';
import type {
  AppSettings,
  FareType,
  GateDirection,
  GateEvaluationResult,
  GateMethod,
  GateRecord,
  OpenPaymentProfile,
  OperationsSampleRecord,
  QrTicket,
  QrTicketPayload,
  TransitCard,
  TripRecord,
  UserProfile,
  WalletTransaction,
} from '../domain/types';
import {
  computeGateRecordHmac,
  generateUuid,
  hashPin,
  signQrTicketPayload,
  verifyQrTicketSignature,
} from './crypto';
import { buildWeeklySampleOperations } from './sampleOperations';

export interface TransitDatabaseSnapshot {
  cards: TransitCard[];
  activeCardId: string | null;
  tickets: QrTicket[];
  trips: TripRecord[];
  walletTransactions: WalletTransaction[];
  gateRecords: GateRecord[];
  blockedCardUids: string[];
  openPayment: OpenPaymentProfile;
  userProfile: UserProfile;
  settings: AppSettings;
  sampleOperations: OperationsSampleRecord[];
}

const DB_STORAGE_KEY = 'pyline_local_room_db_v1';
const DEFAULT_STAFF_PIN = '2026';

function createInitialSnapshot(defaultPinHash: string): TransitDatabaseSnapshot {
  const now = Date.now();
  const primaryCard: TransitCard = {
    id: 'card-primary',
    uid: 'A47F22C1',
    label: 'My Putrajaya Card',
    type: 'virtual',
    balanceSen: 2450,
    lastKnownBalanceSen: 2450,
    isBlocked: false,
    isActiveJourney: false,
    entryStationCode: null,
    entryTimeMs: null,
    createdAtMs: now - 14 * 86_400_000,
  };

  const secondaryCard: TransitCard = {
    id: 'card-blocked-demo',
    uid: 'DE0911F0',
    label: 'Spare NFC Tag',
    type: 'nfc_tag',
    balanceSen: 1200,
    lastKnownBalanceSen: 1200,
    isBlocked: true,
    isActiveJourney: false,
    entryStationCode: null,
    entryTimeMs: null,
    createdAtMs: now - 30 * 86_400_000,
  };

  const initialTrips: TripRecord[] = [
    {
      id: 'trip-4f8a12c0',
      transactionUuid: '4f8a12c0-7b31-4e92-a114-92d5c1e03841',
      originCode: 'PY21',
      destinationCode: 'PY41',
      fareSen: 360,
      method: 'nfc_card',
      fareType: 'card',
      startedAtMs: now - 26 * 3_600_000,
      completedAtMs: now - 25.3 * 3_600_000,
    },
    {
      id: 'trip-9b3d44e1',
      transactionUuid: '9b3d44e1-2c08-4f17-8e52-1a7c094d66b2',
      originCode: 'PY09',
      destinationCode: 'PY21',
      fareSen: 300,
      method: 'phone_card',
      fareType: 'card',
      startedAtMs: now - 5 * 3_600_000,
      completedAtMs: now - 4.5 * 3_600_000,
    },
  ];

  const initialTransactions: WalletTransaction[] = [
    {
      uuid: '7e21c0a9-541f-4b88-9d01-33fe8b2019c4',
      cardId: primaryCard.id,
      kind: 'topup',
      amountSen: 3000,
      description: 'Quick top up',
      stationCode: null,
      createdAtMs: now - 48 * 3_600_000,
    },
    {
      uuid: '4f8a12c0-7b31-4e92-a114-92d5c1e03841',
      cardId: primaryCard.id,
      kind: 'fare',
      amountSen: -360,
      description: 'Trip PY21 to PY41',
      stationCode: 'PY41',
      createdAtMs: now - 25.3 * 3_600_000,
    },
    {
      uuid: '9b3d44e1-2c08-4f17-8e52-1a7c094d66b2',
      cardId: primaryCard.id,
      kind: 'fare',
      amountSen: -300,
      description: 'Trip PY09 to PY21',
      stationCode: 'PY21',
      createdAtMs: now - 4.5 * 3_600_000,
    },
  ];

  return {
    cards: [primaryCard, secondaryCard],
    activeCardId: primaryCard.id,
    tickets: [],
    trips: initialTrips,
    walletTransactions: initialTransactions,
    gateRecords: [],
    blockedCardUids: [secondaryCard.uid],
    openPayment: {
      enabled: true,
      tokenId: 'pyt_8c41d9e20a7b',
      maskedLabel: 'Account Token •••• 4821',
      simulateDecline: false,
      isActiveJourney: false,
      entryStationCode: null,
      entryTimeMs: null,
      lastChargedFareSen: null,
      lastStatusMessage: null,
    },
    userProfile: {
      fullName: 'Daniel Hakim',
      email: 'daniel.hakim@example.my',
      homeStationCode: 'PY21',
      concessionEligible: false,
      defaultFareType: 'card',
    },
    settings: {
      theme: 'light',
      staffPinHash: defaultPinHash,
      offlineGateMode: false,
      hceEnabled: true,
      privacyShareUsage: false,
      privacyKeepHistoryDays: 90,
    },
    sampleOperations: buildWeeklySampleOperations(now),
  };
}

function saveSnapshot(snapshot: TransitDatabaseSnapshot): void {
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(snapshot));
}

export async function loadDatabaseSnapshot(): Promise<TransitDatabaseSnapshot> {
  const defaultPinHash = await hashPin(DEFAULT_STAFF_PIN);
  const raw = localStorage.getItem(DB_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as TransitDatabaseSnapshot;
      if (parsed && Array.isArray(parsed.cards) && Array.isArray(parsed.sampleOperations)) {
        return parsed;
      }
    } catch {
      // Fall through to re-seed cleanly
    }
  }
  const initial = createInitialSnapshot(defaultPinHash);
  saveSnapshot(initial);
  return initial;
}

export function getActiveCard(snapshot: TransitDatabaseSnapshot): TransitCard | undefined {
  return (
    snapshot.cards.find((c) => c.id === snapshot.activeCardId) ??
    snapshot.cards[0]
  );
}

export function getProcessedUuids(snapshot: TransitDatabaseSnapshot): Set<string> {
  const set = new Set<string>();
  for (const tx of snapshot.walletTransactions) set.add(tx.uuid);
  for (const g of snapshot.gateRecords) set.add(g.uuid);
  for (const t of snapshot.trips) set.add(t.transactionUuid);
  return set;
}

export function persistAndReturn(snapshot: TransitDatabaseSnapshot): TransitDatabaseSnapshot {
  saveSnapshot(snapshot);
  return snapshot;
}

export function topUpCard(
  snapshot: TransitDatabaseSnapshot,
  cardId: string,
  amountSen: number,
  transactionUuid = generateUuid()
): { snapshot: TransitDatabaseSnapshot; error?: string } {
  if (!Number.isInteger(amountSen) || amountSen <= 0) {
    return { snapshot, error: 'Enter a valid top-up amount.' };
  }
  if (amountSen > 50000) {
    return { snapshot, error: 'Maximum single top up is RM 500.00.' };
  }
  const processed = getProcessedUuids(snapshot);
  if (processed.has(transactionUuid)) {
    return { snapshot };
  }
  const idx = snapshot.cards.findIndex((c) => c.id === cardId);
  if (idx < 0) {
    return { snapshot, error: 'Selected card was not found.' };
  }

  const card = snapshot.cards[idx];
  const updatedCard: TransitCard = {
    ...card,
    balanceSen: card.balanceSen + amountSen,
    lastKnownBalanceSen: card.balanceSen + amountSen,
  };
  const nextCards = [...snapshot.cards];
  nextCards[idx] = updatedCard;

  const tx: WalletTransaction = {
    uuid: transactionUuid,
    cardId: card.id,
    kind: 'topup',
    amountSen,
    description: `Top up (${card.label})`,
    stationCode: null,
    createdAtMs: Date.now(),
  };

  return {
    snapshot: persistAndReturn({
      ...snapshot,
      cards: nextCards,
      walletTransactions: [tx, ...snapshot.walletTransactions],
    }),
  };
}

export function createTransitCard(
  snapshot: TransitDatabaseSnapshot,
  params: { label: string; type: 'virtual' | 'nfc_tag'; uid?: string; initialBalanceSen?: number }
): { snapshot: TransitDatabaseSnapshot; card?: TransitCard; error?: string } {
  const cleanLabel = params.label.trim();
  if (!cleanLabel) {
    return { snapshot, error: 'Please enter a name for the card.' };
  }

  const generatedUid =
    params.uid?.trim().toUpperCase().replace(/[^A-F0-9]/g, '').slice(0, 8) ||
    generateUuid().replace(/-/g, '').slice(0, 8).toUpperCase();

  if (snapshot.cards.some((c) => c.uid === generatedUid)) {
    return { snapshot, error: `A card with ID ${generatedUid} is already registered.` };
  }

  const startBalance = Math.max(0, Math.round(params.initialBalanceSen ?? 0));
  const card: TransitCard = {
    id: `card-${generateUuid().slice(0, 8)}`,
    uid: generatedUid,
    label: cleanLabel,
    type: params.type,
    balanceSen: startBalance,
    lastKnownBalanceSen: startBalance,
    isBlocked: false,
    isActiveJourney: false,
    entryStationCode: null,
    entryTimeMs: null,
    createdAtMs: Date.now(),
  };

  const nextTransactions = [...snapshot.walletTransactions];
  if (startBalance > 0) {
    nextTransactions.unshift({
      uuid: generateUuid(),
      cardId: card.id,
      kind: 'topup',
      amountSen: startBalance,
      description: `Initial balance (${card.label})`,
      stationCode: null,
      createdAtMs: Date.now(),
    });
  }

  return {
    card,
    snapshot: persistAndReturn({
      ...snapshot,
      cards: [card, ...snapshot.cards],
      activeCardId: card.id,
      walletTransactions: nextTransactions,
    }),
  };
}

export async function issueSignedQrTicket(
  snapshot: TransitDatabaseSnapshot,
  params: {
    originCode: string;
    destinationCode: string;
    fareType: FareType;
    source: 'app' | 'kiosk';
    payFromCardId?: string;
    transactionUuid?: string;
  }
): Promise<{ snapshot: TransitDatabaseSnapshot; ticket?: QrTicket; error?: string }> {
  const check = canPurchaseTicket(params.originCode, params.destinationCode);
  if (!check.allowed) {
    return { snapshot, error: check.reason };
  }

  const fare = calculateFareByStationCodes(params.originCode, params.destinationCode, params.fareType);
  if (!fare) {
    return { snapshot, error: 'Unable to calculate fare for selected stations.' };
  }

  const txUuid = params.transactionUuid ?? generateUuid();
  const existingTicket = snapshot.tickets.find((t) => t.transactionUuid === txUuid);
  if (existingTicket) {
    return { snapshot, ticket: existingTicket };
  }

  let nextCards = snapshot.cards;
  const nextTransactions = [...snapshot.walletTransactions];

  if (params.source === 'app' && params.payFromCardId) {
    const idx = snapshot.cards.findIndex((c) => c.id === params.payFromCardId);
    if (idx < 0) {
      return { snapshot, error: 'Selected transit card not found.' };
    }
    const card = snapshot.cards[idx];
    if (card.balanceSen < fare.selectedFareSen) {
      return {
        snapshot,
        error: `Insufficient balance (${formatSen(card.balanceSen)}). Ticket costs ${formatSen(fare.selectedFareSen)}.`,
      };
    }
    const nextBalance = Math.max(0, card.balanceSen - fare.selectedFareSen);
    nextCards = [...snapshot.cards];
    nextCards[idx] = {
      ...card,
      balanceSen: nextBalance,
      lastKnownBalanceSen: nextBalance,
    };
    nextTransactions.unshift({
      uuid: txUuid,
      cardId: card.id,
      kind: 'ticket_purchase',
      amountSen: -fare.selectedFareSen,
      description: `QR ticket ${params.originCode} to ${params.destinationCode}`,
      stationCode: params.originCode,
      createdAtMs: Date.now(),
    });
  } else if (params.source === 'kiosk') {
    nextTransactions.unshift({
      uuid: txUuid,
      cardId: null,
      kind: 'kiosk_cash',
      amountSen: -fare.selectedFareSen,
      description: `Kiosk ticket ${params.originCode} to ${params.destinationCode}`,
      stationCode: params.originCode,
      createdAtMs: Date.now(),
    });
  }

  const now = Date.now();
  const ticketId = `PYT-${generateUuid().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
  const payload: QrTicketPayload = {
    ticketId,
    originCode: params.originCode,
    destinationCode: params.destinationCode,
    fareType: params.fareType,
    fareSen: fare.selectedFareSen,
    issuedAtMs: now,
    expiresAtMs: now + QR_TICKET_VALIDITY_MS,
    nonce: generateUuid().slice(0, 8),
  };

  const signatureHex = await signQrTicketPayload(payload);
  const ticket: QrTicket = {
    id: ticketId,
    payload,
    signatureHex,
    status: 'active',
    entryStationCode: null,
    entryTimeMs: null,
    exitStationCode: null,
    exitTimeMs: null,
    source: params.source,
    transactionUuid: txUuid,
  };

  return {
    ticket,
    snapshot: persistAndReturn({
      ...snapshot,
      cards: nextCards,
      tickets: [ticket, ...snapshot.tickets],
      walletTransactions: nextTransactions,
    }),
  };
}

export async function recordGateTap(
  snapshot: TransitDatabaseSnapshot,
  params: {
    stationCode: string;
    direction: GateDirection;
    method: GateMethod;
    cardUid?: string;
    qrTicket?: QrTicket;
    tamperQr?: boolean;
    transactionUuid?: string;
  }
): Promise<{
  snapshot: TransitDatabaseSnapshot;
  result: GateEvaluationResult;
  gateRecord: GateRecord;
}> {
  const txUuid = params.transactionUuid ?? generateUuid();
  const processed = getProcessedUuids(snapshot);
  const blockedSet = new Set(snapshot.blockedCardUids);
  const isOffline = snapshot.settings.offlineGateMode;
  const now = Date.now();

  let result: GateEvaluationResult;
  let credentialRef = 'UNKNOWN';
  let nextCards = snapshot.cards;
  let nextTickets = snapshot.tickets;
  let nextTrips = snapshot.trips;
  let nextTransactions = snapshot.walletTransactions;
  let nextOpenPayment = snapshot.openPayment;

  if (params.method === 'nfc_card' || params.method === 'phone_card') {
    const cleanUid = (params.cardUid ?? '').trim().toUpperCase();
    credentialRef = cleanUid || 'UNKNOWN';
    const cardIdx = snapshot.cards.findIndex((c) => c.uid === cleanUid);
    const card = cardIdx >= 0 ? snapshot.cards[cardIdx] : undefined;

    result = evaluateGateCardAccess({
      card,
      blockedCardUids: blockedSet,
      direction: params.direction,
      stationCode: params.stationCode,
      isOffline,
      transactionUuid: txUuid,
      processedUuids: processed,
    });

    if (result.outcome === 'open' && card && !processed.has(txUuid)) {
      nextCards = [...snapshot.cards];
      if (params.direction === 'entry') {
        nextCards[cardIdx] = {
          ...card,
          isActiveJourney: true,
          entryStationCode: params.stationCode,
          entryTimeMs: now,
        };
      } else {
        const nextBalance = result.balanceAfterSen ?? Math.max(0, card.balanceSen - result.fareSen);
        nextCards[cardIdx] = {
          ...card,
          balanceSen: nextBalance,
          lastKnownBalanceSen: nextBalance,
          isActiveJourney: false,
          entryStationCode: null,
          entryTimeMs: null,
        };
        if (result.fareSen > 0) {
          nextTransactions = [
            {
              uuid: txUuid,
              cardId: card.id,
              kind: 'fare',
              amountSen: -result.fareSen,
              description: `Trip ${card.entryStationCode ?? params.stationCode} to ${params.stationCode}`,
              stationCode: params.stationCode,
              createdAtMs: now,
            },
            ...snapshot.walletTransactions,
          ];
          nextTrips = [
            {
              id: `trip-${generateUuid().slice(0, 8)}`,
              transactionUuid: txUuid,
              originCode: card.entryStationCode ?? params.stationCode,
              destinationCode: params.stationCode,
              fareSen: result.fareSen,
              method: params.method,
              fareType: 'card',
              startedAtMs: card.entryTimeMs ?? now,
              completedAtMs: now,
            },
            ...snapshot.trips,
          ];
        }
      }
    }
  } else if (params.method === 'open_payment') {
    credentialRef = snapshot.openPayment.tokenId;
    result = evaluateGateOpenPaymentAccess({
      profile: snapshot.openPayment,
      direction: params.direction,
      stationCode: params.stationCode,
    });

    if (result.outcome === 'open') {
      if (params.direction === 'entry') {
        nextOpenPayment = {
          ...snapshot.openPayment,
          isActiveJourney: true,
          entryStationCode: params.stationCode,
          entryTimeMs: now,
          lastStatusMessage: `Active trip from ${params.stationCode}`,
        };
      } else {
        nextOpenPayment = {
          ...snapshot.openPayment,
          isActiveJourney: false,
          entryStationCode: null,
          entryTimeMs: null,
          lastChargedFareSen: result.fareSen,
          lastStatusMessage: `Charged ${formatSen(result.fareSen)} at ${params.stationCode}`,
        };
        nextTransactions = [
          {
            uuid: txUuid,
            cardId: null,
            kind: 'open_payment_fare',
            amountSen: -result.fareSen,
            description: `Open payment ${snapshot.openPayment.entryStationCode ?? params.stationCode} to ${params.stationCode}`,
            stationCode: params.stationCode,
            createdAtMs: now,
          },
          ...snapshot.walletTransactions,
        ];
        nextTrips = [
          {
            id: `trip-${generateUuid().slice(0, 8)}`,
            transactionUuid: txUuid,
            originCode: snapshot.openPayment.entryStationCode ?? params.stationCode,
            destinationCode: params.stationCode,
            fareSen: result.fareSen,
            method: 'open_payment',
            fareType: 'card',
            startedAtMs: snapshot.openPayment.entryTimeMs ?? now,
            completedAtMs: now,
          },
          ...snapshot.trips,
        ];
      }
    } else if (result.suggestFallback) {
      nextOpenPayment = {
        ...snapshot.openPayment,
        lastStatusMessage: result.reason,
      };
    }
  } else {
    // QR Ticket
    const storedTicket = params.qrTicket
      ? snapshot.tickets.find((t) => t.id === params.qrTicket?.id) ?? params.qrTicket
      : undefined;
    credentialRef = storedTicket?.id ?? 'INVALID-QR';

    let sigValid = false;
    if (storedTicket) {
      const payloadToVerify: QrTicketPayload = params.tamperQr
        ? { ...storedTicket.payload, fareSen: Math.max(0, storedTicket.payload.fareSen - 100) }
        : storedTicket.payload;
      sigValid = await verifyQrTicketSignature(payloadToVerify, storedTicket.signatureHex);
    }

    result = evaluateGateQrAccess({
      ticket: storedTicket,
      signatureValid: sigValid,
      direction: params.direction,
      stationCode: params.stationCode,
      nowMs: now,
    });

    if (result.outcome === 'open' && storedTicket) {
      const tIdx = snapshot.tickets.findIndex((t) => t.id === storedTicket.id);
      if (tIdx >= 0) {
        nextTickets = [...snapshot.tickets];
        if (params.direction === 'entry') {
          nextTickets[tIdx] = {
            ...nextTickets[tIdx],
            status: 'in_transit',
            entryStationCode: params.stationCode,
            entryTimeMs: now,
          };
        } else {
          nextTickets[tIdx] = {
            ...nextTickets[tIdx],
            status: 'used',
            exitStationCode: params.stationCode,
            exitTimeMs: now,
          };
          nextTrips = [
            {
              id: `trip-${generateUuid().slice(0, 8)}`,
              transactionUuid: txUuid,
              originCode: storedTicket.payload.originCode,
              destinationCode: params.stationCode,
              fareSen: storedTicket.payload.fareSen,
              method: 'qr_ticket',
              fareType: storedTicket.payload.fareType,
              startedAtMs: storedTicket.entryTimeMs ?? storedTicket.payload.issuedAtMs,
              completedAtMs: now,
            },
            ...snapshot.trips,
          ];
        }
      }
    }
  }

  // Save record locally BEFORE syncing, signed with HMAC-SHA256
  const unsignedRecord: Omit<GateRecord, 'hmacHex' | 'synced' | 'syncedAtMs'> = {
    uuid: txUuid,
    stationCode: params.stationCode,
    direction: params.direction,
    method: params.method,
    credentialRef,
    outcome: result.outcome,
    reason: result.reason,
    fareSen: result.fareSen,
    balanceAfterSen: result.balanceAfterSen,
    isOffline,
    createdAtMs: now,
  };
  const hmacHex = await computeGateRecordHmac(unsignedRecord);
  const gateRecord: GateRecord = {
    ...unsignedRecord,
    hmacHex,
    synced: false, // Always queued first (survives restarts)
    syncedAtMs: null,
  };

  // Deduplicate by UUID in audit/outbox queue
  const exists = snapshot.gateRecords.some((r) => r.uuid === gateRecord.uuid);
  const nextGateRecords = exists ? snapshot.gateRecords : [gateRecord, ...snapshot.gateRecords];

  const nextSnapshot = persistAndReturn({
    ...snapshot,
    cards: nextCards,
    tickets: nextTickets,
    trips: nextTrips,
    walletTransactions: nextTransactions,
    openPayment: nextOpenPayment,
    gateRecords: nextGateRecords,
  });

  return { snapshot: nextSnapshot, result, gateRecord };
}

export function syncPendingGateRecords(snapshot: TransitDatabaseSnapshot): {
  snapshot: TransitDatabaseSnapshot;
  syncedCount: number;
} {
  const now = Date.now();
  let syncedCount = 0;
  const seen = new Set<string>();
  const deduped: GateRecord[] = [];

  for (const record of snapshot.gateRecords) {
    if (seen.has(record.uuid)) continue;
    seen.add(record.uuid);
    if (!record.synced) {
      syncedCount += 1;
      deduped.push({ ...record, synced: true, syncedAtMs: now });
    } else {
      deduped.push(record);
    }
  }

  return {
    syncedCount,
    snapshot: persistAndReturn({
      ...snapshot,
      gateRecords: deduped,
    }),
  };
}

export function toggleBlockCard(
  snapshot: TransitDatabaseSnapshot,
  cardUid: string,
  blocked: boolean
): TransitDatabaseSnapshot {
  const cleanUid = cardUid.trim().toUpperCase();
  const nextCards = snapshot.cards.map((c) =>
    c.uid === cleanUid ? { ...c, isBlocked: blocked } : c
  );
  const nextSet = new Set(snapshot.blockedCardUids);
  if (blocked) {
    nextSet.add(cleanUid);
  } else {
    nextSet.delete(cleanUid);
  }

  return persistAndReturn({
    ...snapshot,
    cards: nextCards,
    blockedCardUids: Array.from(nextSet),
  });
}

export async function verifyStaffPin(snapshot: TransitDatabaseSnapshot, pin: string): Promise<boolean> {
  const candidate = await hashPin(pin);
  return candidate === snapshot.settings.staffPinHash;
}

export async function updateStaffPin(
  snapshot: TransitDatabaseSnapshot,
  newPin: string
): Promise<TransitDatabaseSnapshot> {
  const hash = await hashPin(newPin);
  return persistAndReturn({
    ...snapshot,
    settings: {
      ...snapshot.settings,
      staffPinHash: hash,
    },
  });
}
