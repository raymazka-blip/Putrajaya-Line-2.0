import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, Clock, QrCode, ShieldCheck, X } from 'lucide-react';
import { PUTRAJAYA_STATIONS, getStationByCode } from '../domain/stations';
import {
  calculateFareByStationCodes,
  canPurchaseTicket,
  formatSen,
  getDisplayTicketStatus,
  serializeQrPayload,
} from '../domain/transitRules';
import type { FareType, QrTicket, TransitCard } from '../domain/types';
import { QrCodeView } from './QrCodeView';

interface TicketsViewProps {
  tickets: QrTicket[];
  activeCard: TransitCard | undefined;
  defaultFareType: FareType;
  initialOrigin: string;
  initialDestination: string;
  selectedTicket: QrTicket | null;
  onSelectTicket: (ticket: QrTicket | null) => void;
  onBuyTicket: (originCode: string, destinationCode: string, fareType: FareType) => Promise<void>;
}

const FARE_TYPES: { id: FareType; label: string; hint: string }[] = [
  { id: 'card', label: 'Card', hint: 'Standard rate' },
  { id: 'cash', label: 'Cash', hint: 'Rounded to 10 sen' },
  { id: 'concession', label: 'Concession', hint: '50% off card rate' },
];

export function TicketsView({
  tickets,
  activeCard,
  defaultFareType,
  initialOrigin,
  initialDestination,
  selectedTicket,
  onSelectTicket,
  onBuyTicket,
}: TicketsViewProps) {
  const [originCode, setOriginCode] = useState(initialOrigin);
  const [destinationCode, setDestinationCode] = useState(initialDestination);
  const [fareType, setFareType] = useState<FareType>(defaultFareType);
  const [buying, setBuying] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    setOriginCode(initialOrigin);
    setDestinationCode(initialDestination);
  }, [initialOrigin, initialDestination]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const purchaseCheck = useMemo(
    () => canPurchaseTicket(originCode, destinationCode),
    [originCode, destinationCode]
  );

  const fareBreakdown = useMemo(
    () => calculateFareByStationCodes(originCode, destinationCode, fareType),
    [originCode, destinationCode, fareType]
  );

  const handleSwap = () => {
    setOriginCode(destinationCode);
    setDestinationCode(originCode);
    setFormError(null);
  };

  const handlePurchase = async () => {
    if (!purchaseCheck.allowed) {
      setFormError(purchaseCheck.reason ?? 'Please choose two different stations.');
      return;
    }
    if (!activeCard) {
      setFormError('Create a transit card in the Card tab before purchasing a ticket.');
      return;
    }
    if (fareBreakdown && activeCard.balanceSen < fareBreakdown.selectedFareSen) {
      setFormError(
        `Insufficient card balance (${formatSen(activeCard.balanceSen)}). Top up or pick a shorter trip.`
      );
      return;
    }
    setFormError(null);
    setBuying(true);
    try {
      await onBuyTicket(originCode, destinationCode, fareType);
    } finally {
      setBuying(false);
    }
  };

  const formatCountdown = (expiresAtMs: number) => {
    const diffMs = expiresAtMs - nowMs;
    if (diffMs <= 0) return 'Expired';
    const mins = Math.floor(diffMs / 60_000);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return hrs > 0 ? `${hrs}h ${remMins}m left` : `${remMins}m left`;
  };

  const statusMeta = (ticket: QrTicket) => {
    const status = getDisplayTicketStatus(ticket, nowMs);
    if (status === 'active') return { label: 'Active', cls: 'text-emerald-700 dark:text-emerald-400' };
    if (status === 'in_transit') return { label: 'In transit', cls: 'text-amber-700 dark:text-amber-400' };
    if (status === 'used') return { label: 'Used', cls: 'text-slate-500 dark:text-slate-400' };
    return { label: 'Expired', cls: 'text-red-600 dark:text-red-400' };
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Tickets
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Purchase a signed, time-limited QR ticket valid for 2 hours from issue.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Buy Ticket Card */}
        <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Buy single-journey ticket
          </h2>

          <div className="space-y-3">
            <div>
              <label htmlFor="ticket-origin" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Origin station
              </label>
              <select
                id="ticket-origin"
                value={originCode}
                onChange={(e) => {
                  setOriginCode(e.target.value);
                  setFormError(null);
                }}
                className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white"
              >
                {PUTRAJAYA_STATIONS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap origin and destination stations"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Swap stations
              </button>
            </div>

            <div>
              <label htmlFor="ticket-destination" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Destination station
              </label>
              <select
                id="ticket-destination"
                value={destinationCode}
                onChange={(e) => {
                  setDestinationCode(e.target.value);
                  setFormError(null);
                }}
                className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white"
              >
                {PUTRAJAYA_STATIONS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Fare Type Segmented Control */}
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">Fare type</p>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {FARE_TYPES.map((ft) => (
                <button
                  key={ft.id}
                  type="button"
                  onClick={() => setFareType(ft.id)}
                  className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    fareType === ft.id
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {ft.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {FARE_TYPES.find((f) => f.id === fareType)?.hint}
            </p>
          </div>

          {/* Live Fare Summary */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Stops along line</span>
              <span className="font-mono tabular-nums">
                {fareBreakdown ? fareBreakdown.stops : 0}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Card rate</span>
              <span className="font-mono tabular-nums">
                {fareBreakdown ? formatSen(fareBreakdown.cardFareSen) : 'RM 0.00'}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">Total fare</span>
              <span className="text-2xl font-bold text-slate-900 dark:text-amber-300 tabular-nums">
                {fareBreakdown && purchaseCheck.allowed
                  ? formatSen(fareBreakdown.selectedFareSen)
                  : '—'}
              </span>
            </div>
          </div>

          {!purchaseCheck.allowed && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              {purchaseCheck.reason}
            </p>
          )}
          {formError && (
            <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>
          )}

          <button
            type="button"
            disabled={buying || !purchaseCheck.allowed}
            onClick={handlePurchase}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 text-sm font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-45 transition-colors cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            {buying
              ? 'Issuing ticket...'
              : fareBreakdown && purchaseCheck.allowed
              ? `Buy Ticket · ${formatSen(fareBreakdown.selectedFareSen)}`
              : 'Select two different stations'}
          </button>

          {activeCard && (
            <p className="text-xs text-center text-slate-500 dark:text-slate-400">
              Paid from {activeCard.label} (balance {formatSen(activeCard.balanceSen)})
            </p>
          )}
        </section>

        {/* My Tickets List */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Your QR tickets
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'}
            </span>
          </div>

          {tickets.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 py-14 px-6 text-center">
              <QrCode className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                No tickets yet
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Choose your origin and destination to generate a signed QR ticket.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((ticket) => {
                const origin = getStationByCode(ticket.payload.originCode);
                const dest = getStationByCode(ticket.payload.destinationCode);
                const meta = statusMeta(ticket);
                const displayStatus = getDisplayTicketStatus(ticket, nowMs);
                const muted = displayStatus === 'used' || displayStatus === 'expired';
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => onSelectTicket(ticket)}
                    className={`w-full text-left rounded-2xl border p-5 transition-colors cursor-pointer ${
                      muted
                        ? 'bg-slate-50 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800 opacity-80 hover:opacity-100'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-500/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold ${meta.cls}`}>
                          {meta.label}
                          <span className="mx-1.5 text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-500 dark:text-slate-400 font-normal capitalize">
                            {ticket.payload.fareType}
                          </span>
                          {ticket.source === 'kiosk' && (
                            <>
                              <span className="mx-1.5 text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                              <span className="text-slate-500 dark:text-slate-400 font-normal">Kiosk</span>
                            </>
                          )}
                        </p>
                        <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white truncate">
                          {origin?.name ?? ticket.payload.originCode} → {dest?.name ?? ticket.payload.destinationCode}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {ticket.id}
                          <span className="mx-1.5 font-sans" aria-hidden="true">·</span>
                          <span className="font-sans tabular-nums">
                            {displayStatus === 'used'
                              ? 'Redeemed'
                              : formatCountdown(ticket.payload.expiresAtMs)}
                          </span>
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatSen(ticket.payload.fareSen)}
                        </p>
                        <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                          View QR
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* QR Ticket Detail Modal */}
      {selectedTicket && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          onClick={() => onSelectTicket(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className={`text-xs font-semibold ${statusMeta(selectedTicket).cls}`}>
                  {statusMeta(selectedTicket).label}
                  <span className="mx-1.5 text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                  <span className="font-normal text-slate-500 dark:text-slate-400 capitalize">
                    {selectedTicket.payload.fareType} fare
                  </span>
                </p>
                <h2 id="qr-modal-title" className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  {selectedTicket.payload.originCode} → {selectedTicket.payload.destinationCode}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {getStationByCode(selectedTicket.payload.originCode)?.name} to{' '}
                  {getStationByCode(selectedTicket.payload.destinationCode)?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectTicket(null)}
                aria-label="Close QR ticket"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col items-center justify-center py-2">
              <QrCodeView
                value={`${serializeQrPayload(selectedTicket.payload)}|SIG:${selectedTicket.signatureHex.slice(0, 48)}`}
                size={210}
                label={`QR code for ticket ${selectedTicket.id}`}
              />
              <p className="mt-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                {selectedTicket.id}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Validity
                </span>
                <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                  {getDisplayTicketStatus(selectedTicket, nowMs) === 'used'
                    ? 'Already redeemed'
                    : formatCountdown(selectedTicket.payload.expiresAtMs)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Fare paid
                </span>
                <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                  {formatSen(selectedTicket.payload.fareSen)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> Digital signature
                </span>
                <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                  ECDSA {selectedTicket.signatureHex.slice(0, 10)}…
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectTicket(null)}
              className="w-full min-h-[46px] rounded-xl bg-slate-900 dark:bg-amber-400 text-sm font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-amber-300 transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
