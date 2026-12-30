export type FareType = 'card' | 'cash' | 'concession';

export type TicketStatus = 'active' | 'in_transit' | 'used' | 'expired';

export type GateDirection = 'entry' | 'exit';

export type GateMethod = 'nfc_card' | 'phone_card' | 'qr_ticket' | 'open_payment';

export type ThemeMode = 'light' | 'dark' | 'system';

export type PassengerTab = 'home' | 'stations' | 'tickets' | 'card' | 'account';

export type StaffTab = 'kiosk' | 'gate' | 'operations' | 'security';

export interface TransitCard {
  id: string;
  uid: string;
  label: string;
  type: 'virtual' | 'nfc_tag';
  balanceSen: number;
  lastKnownBalanceSen: number;
  isBlocked: boolean;
  isActiveJourney: boolean;
  entryStationCode: string | null;
  entryTimeMs: number | null;
  createdAtMs: number;
}

export interface QrTicketPayload {
  ticketId: string;
  originCode: string;
  destinationCode: string;
  fareType: FareType;
  fareSen: number;
  issuedAtMs: number;
  expiresAtMs: number;
  nonce: string;
}

export interface QrTicket {
  id: string;
  payload: QrTicketPayload;
  signatureHex: string;
  status: TicketStatus;
  entryStationCode: string | null;
  entryTimeMs: number | null;
  exitStationCode: string | null;
  exitTimeMs: number | null;
  source: 'app' | 'kiosk';
  transactionUuid: string;
}

export interface WalletTransaction {
  uuid: string;
  cardId: string | null;
  kind: 'topup' | 'fare' | 'ticket_purchase' | 'open_payment_fare' | 'kiosk_cash' | 'refund';
  amountSen: number; // positive = credit, negative = debit
  description: string;
  stationCode: string | null;
  createdAtMs: number;
}

export interface TripRecord {
  id: string;
  transactionUuid: string;
  originCode: string;
  destinationCode: string;
  fareSen: number;
  method: GateMethod;
  fareType: FareType;
  startedAtMs: number;
  completedAtMs: number;
}

export interface GateRecord {
  uuid: string;
  stationCode: string;
  direction: GateDirection;
  method: GateMethod;
  credentialRef: string;
  outcome: 'open' | 'closed';
  reason: string;
  fareSen: number;
  balanceAfterSen: number | null;
  isOffline: boolean;
  createdAtMs: number;
  hmacHex: string;
  synced: boolean;
  syncedAtMs: number | null;
}

export interface OpenPaymentProfile {
  enabled: boolean;
  tokenId: string;
  maskedLabel: string;
  simulateDecline: boolean;
  isActiveJourney: boolean;
  entryStationCode: string | null;
  entryTimeMs: number | null;
  lastChargedFareSen: number | null;
  lastStatusMessage: string | null;
}

export interface UserProfile {
  fullName: string;
  email: string;
  homeStationCode: string;
  concessionEligible: boolean;
  defaultFareType: FareType;
}

export interface AppSettings {
  theme: ThemeMode;
  staffPinHash: string;
  offlineGateMode: boolean;
  hceEnabled: boolean;
  privacyShareUsage: boolean;
  privacyKeepHistoryDays: number;
}

export interface OperationsSampleRecord {
  id: string;
  dateKey: string; // YYYY-MM-DD
  stationCode: string;
  entries: number;
  exits: number;
  revenueSen: number;
  faults: number;
  faultDetails: string[];
}

export interface KioskChangeBreakdown {
  denominationSen: number;
  label: string;
  count: number;
}

export interface GateEvaluationResult {
  outcome: 'open' | 'closed';
  reason: string;
  fareSen: number;
  balanceAfterSen: number | null;
  suggestTopUp?: boolean;
  suggestFallback?: boolean;
  isFault?: boolean;
}
