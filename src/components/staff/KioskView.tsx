import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Banknote, Coins, RotateCcw, Ticket, Timer } from 'lucide-react';
import { PUTRAJAYA_STATIONS, getStationByCode } from '../../domain/stations';
import {
  KIOSK_INACTIVITY_TIMEOUT_SECONDS,
  MYR_DENOMINATIONS,
  calculateFareByStationCodes,
  calculateKioskChange,
  canPurchaseTicket,
  formatSen,
  serializeQrPayload,
} from '../../domain/transitRules';
import type { FareType, QrTicket } from '../../domain/types';
import { QrCodeView } from '../QrCodeView';

interface KioskViewProps {
  defaultOriginCode: string;
  onIssueKioskTicket: (
    originCode: string,
    destinationCode: string,
    fareType: FareType
  ) => Promise<QrTicket | undefined>;
}

export function KioskView({ defaultOriginCode, onIssueKioskTicket }: KioskViewProps) {
  const [originCode, setOriginCode] = useState(defaultOriginCode || 'PY21');
  const [destinationCode, setDestinationCode] = useState<string>(
    defaultOriginCode === 'PY41' ? 'PY21' : 'PY41'
  );
  const [fareType, setFareType] = useState<FareType>('cash');
  const [insertedSen, setInsertedSen] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(KIOSK_INACTIVITY_TIMEOUT_SECONDS);
  const [issuedTicket, setIssuedTicket] = useState<QrTicket | null>(null);
  const [lastRefundMessage, setLastRefundMessage] = useState<string | null>(null);
  const [lastChange, setLastChange] = useState<{ changeSen: number; breakdown: { label: string; count: number }[] } | null>(null);
  const [issuing, setIssuing] = useState(false);

  const insertedRef = useRef(0);
  insertedRef.current = insertedSen;

  const purchaseCheck = useMemo(
    () => canPurchaseTicket(originCode, destinationCode),
    [originCode, destinationCode]
  );

  const fare = useMemo(
    () => calculateFareByStationCodes(originCode, destinationCode, fareType),
    [originCode, destinationCode, fareType]
  );

  const requiredSen = fare && purchaseCheck.allowed ? fare.selectedFareSen : 0;

  const resetTimer = useCallback(() => {
    setSecondsLeft(KIOSK_INACTIVITY_TIMEOUT_SECONDS);
  }, []);

  const handleRefund = useCallback((reason: string) => {
    const amount = insertedRef.current;
    if (amount > 0) {
      setLastRefundMessage(`${reason}: refunded ${formatSen(amount)}.`);
    } else {
      setLastRefundMessage(`${reason}. Transaction cancelled.`);
    }
    setInsertedSen(0);
    setIssuedTicket(null);
    setLastChange(null);
    setSecondsLeft(KIOSK_INACTIVITY_TIMEOUT_SECONDS);
  }, []);

  // 30-second inactivity countdown when cash has been inserted or ticket flow is active
  useEffect(() => {
    if (insertedSen === 0 || issuedTicket) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          handleRefund('Session timed out after 30 s inactivity');
          return KIOSK_INACTIVITY_TIMEOUT_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [insertedSen, issuedTicket, handleRefund]);

  const handleInsertMoney = (sen: number) => {
    setLastRefundMessage(null);
    setIssuedTicket(null);
    setLastChange(null);
    setInsertedSen((prev) => prev + sen);
    resetTimer();
  };

  const handleIssueTicket = async () => {
    if (!purchaseCheck.allowed || !fare || insertedSen < fare.selectedFareSen) return;
    setIssuing(true);
    try {
      const change = calculateKioskChange(insertedSen, fare.selectedFareSen);
      const ticket = await onIssueKioskTicket(originCode, destinationCode, fareType);
      if (ticket) {
        setIssuedTicket(ticket);
        setLastChange({
          changeSen: change.changeSen,
          breakdown: change.breakdown.map((b) => ({ label: b.label, count: b.count })),
        });
        setInsertedSen(0);
        setLastRefundMessage(null);
        setSecondsLeft(KIOSK_INACTIVITY_TIMEOUT_SECONDS);
      }
    } finally {
      setIssuing(false);
    }
  };

  const remainingToPay = Math.max(0, requiredSen - insertedSen);
  const canDispense = purchaseCheck.allowed && requiredSen > 0 && insertedSen >= requiredSen;

  return (
    <div className="space-y-5 animate-surface-enter">
      {/* Landscape Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-900 text-white px-5 py-4">
        <div>
          <p className="text-xs text-amber-300 font-medium">Self-service ticket kiosk · Landscape mode</p>
          <h2 className="text-xl font-bold tracking-tight">
            Origin: {originCode} {getStationByCode(originCode)?.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="kiosk-origin" className="sr-only">
            Kiosk origin station
          </label>
          <select
            id="kiosk-origin"
            value={originCode}
            onChange={(e) => {
              setOriginCode(e.target.value);
              setIssuedTicket(null);
              resetTimer();
            }}
            className="min-h-[42px] rounded-xl bg-slate-800 border border-slate-700 px-3 text-sm text-white"
          >
            {PUTRAJAYA_STATIONS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-mono tabular-nums">
            <Timer className={`w-4 h-4 ${secondsLeft <= 10 && insertedSen > 0 ? 'text-red-400' : 'text-amber-300'}`} />
            <span>{secondsLeft}s</span>
          </div>
        </div>
      </div>

      {lastRefundMessage && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 px-4 py-3 text-sm font-medium text-amber-900 dark:text-amber-200">
          {lastRefundMessage}
        </div>
      )}

      {/* Landscape Split: Destination Grid (Left) + Cash & Ticket Summary (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Select destination station
            </h3>
            <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(['cash', 'concession'] as FareType[]).map((ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => {
                    setFareType(ft);
                    setIssuedTicket(null);
                    resetTimer();
                  }}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    fareType === ft
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {ft}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[460px] overflow-y-auto pr-1">
            {PUTRAJAYA_STATIONS.map((station) => {
              const disabled = station.code === originCode;
              const selected = station.code === destinationCode;
              const est = calculateFareByStationCodes(originCode, station.code, fareType);
              return (
                <button
                  key={station.code}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setDestinationCode(station.code);
                    setIssuedTicket(null);
                    setLastChange(null);
                    setLastRefundMessage(null);
                    resetTimer();
                  }}
                  className={`text-left rounded-xl border p-2.5 min-h-[68px] flex flex-col justify-between transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    selected
                      ? 'bg-amber-400 border-amber-500 text-slate-950'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:border-amber-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[11px] font-bold">{station.code}</span>
                    {!disabled && est && (
                      <span className="font-mono text-[11px] tabular-nums opacity-85">
                        {formatSen(est.selectedFareSen)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold leading-tight line-clamp-2 mt-1">
                    {station.name}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Panel: Coins & Notes + Change + Issued Ticket */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-5">
          {issuedTicket ? (
            <div className="text-center space-y-4">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Ticket issued · {issuedTicket.id}
              </p>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {issuedTicket.payload.originCode} → {issuedTicket.payload.destinationCode}
              </h3>
              <QrCodeView
                value={`${serializeQrPayload(issuedTicket.payload)}|SIG:${issuedTicket.signatureHex.slice(0, 48)}`}
                size={180}
                label={`Kiosk ticket ${issuedTicket.id}`}
              />
              {lastChange && lastChange.changeSen > 0 && (
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 p-4 text-left space-y-2">
                  <div className="flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-white">
                    <span>Change returned</span>
                    <span className="tabular-nums">{formatSen(lastChange.changeSen)}</span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                    {lastChange.breakdown.map((b) => (
                      <span key={b.label} className="font-mono tabular-nums">
                        {b.count}× {b.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setIssuedTicket(null);
                  setLastChange(null);
                }}
                className="w-full min-h-[46px] rounded-xl bg-slate-900 dark:bg-amber-400 text-sm font-semibold text-white dark:text-slate-950 cursor-pointer"
              >
                Buy another ticket
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Fare</p>
                  <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {purchaseCheck.allowed ? formatSen(requiredSen) : '—'}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Inserted</p>
                  <p className="mt-1 text-lg font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                    {formatSen(insertedSen)}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {remainingToPay > 0 ? 'Balance due' : 'Change'}
                  </p>
                  <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {remainingToPay > 0
                      ? formatSen(remainingToPay)
                      : formatSen(Math.max(0, insertedSen - requiredSen))}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2 inline-flex items-center gap-1.5">
                  <Banknote className="w-3.5 h-3.5" /> Insert notes
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {MYR_DENOMINATIONS.filter((d) => d.kind === 'note').map((d) => (
                    <button
                      key={d.sen}
                      type="button"
                      onClick={() => handleInsertMoney(d.sen)}
                      className="min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors cursor-pointer tabular-nums"
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2 inline-flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" /> Insert coins
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {MYR_DENOMINATIONS.filter((d) => d.kind === 'coin').map((d) => (
                    <button
                      key={d.sen}
                      type="button"
                      onClick={() => handleInsertMoney(d.sen)}
                      className="min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors cursor-pointer tabular-nums"
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => handleRefund('Cancelled by passenger')}
                  className="min-h-[48px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canDispense || issuing}
                  onClick={handleIssueTicket}
                  className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Ticket className="w-4 h-4" />
                  {issuing ? 'Issuing...' : 'Issue ticket'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
