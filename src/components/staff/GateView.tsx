import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  CreditCard,
  Nfc,
  QrCode,
  Smartphone,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { PUTRAJAYA_STATIONS, getStationByCode } from '../../domain/stations';
import {
  HCE_AID_HEX,
  buildIsoDepSelectApdu,
  formatSen,
  handleIsoDepCommand,
} from '../../domain/transitRules';
import type {
  GateDirection,
  GateEvaluationResult,
  GateMethod,
  OpenPaymentProfile,
  QrTicket,
  TransitCard,
} from '../../domain/types';

interface GateViewProps {
  cards: TransitCard[];
  tickets: QrTicket[];
  openPayment: OpenPaymentProfile;
  offlineGateMode: boolean;
  hceEnabled: boolean;
  onToggleOffline: (offline: boolean) => void;
  onGateTap: (params: {
    stationCode: string;
    direction: GateDirection;
    method: GateMethod;
    cardUid?: string;
    qrTicket?: QrTicket;
    tamperQr?: boolean;
  }) => Promise<GateEvaluationResult>;
}

export function GateView({
  cards,
  tickets,
  openPayment,
  offlineGateMode,
  hceEnabled,
  onToggleOffline,
  onGateTap,
}: GateViewProps) {
  const [stationCode, setStationCode] = useState('PY01');
  const [direction, setDirection] = useState<GateDirection>('entry');
  const [method, setMethod] = useState<GateMethod>('phone_card');
  const [selectedCardUid, setSelectedCardUid] = useState(cards[0]?.uid ?? '');
  const [customUid, setCustomUid] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState(tickets[0]?.id ?? '');
  const [tamperQr, setTamperQr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<GateEvaluationResult | null>(null);
  const [apduTrace, setApduTrace] = useState<string | null>(null);
  const [cameraStatus, setCameraStatus] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!selectedCardUid && cards[0]?.uid) setSelectedCardUid(cards[0].uid);
  }, [cards, selectedCardUid]);

  useEffect(() => {
    if (!selectedTicketId && tickets[0]?.id) setSelectedTicketId(tickets[0].id);
  }, [tickets, selectedTicketId]);

  useEffect(() => {
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const handleOpenCamera = async () => {
    setCameraStatus(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('Camera is unavailable in this browser. Choose a QR ticket from the list below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      setCameraStatus('Camera active. Point at a QR code or select a ticket below.');
    } catch {
      setCameraStatus('Camera permission denied or no camera detected. Select a QR ticket below.');
      setCameraActive(false);
    }
  };

  const handleProcessTap = async (overrideUid?: string) => {
    setBusy(true);
    setApduTrace(null);
    try {
      const activeUid = (overrideUid ?? customUid.trim()) || selectedCardUid;

      if (method === 'phone_card') {
        const selectApdu = buildIsoDepSelectApdu(HCE_AID_HEX);
        const hceResp = handleIsoDepCommand(selectApdu, activeUid, hceEnabled);
        setApduTrace(`TX ${selectApdu}  →  RX ${hceResp.responseHex} · ${hceResp.message.replace(/\.$/, '')}`);
        if (!hceResp.ok) {
          setLastResult({
            outcome: 'closed',
            reason: hceResp.message,
            fareSen: 0,
            balanceAfterSen: null,
            isFault: true,
          });
          return;
        }
      }

      const ticket = tickets.find((t) => t.id === selectedTicketId);
      const result = await onGateTap({
        stationCode,
        direction,
        method,
        cardUid: activeUid,
        qrTicket: ticket,
        tamperQr: method === 'qr_ticket' ? tamperQr : false,
      });
      setLastResult(result);
    } finally {
      setBusy(false);
    }
  };

  const methods: { id: GateMethod; label: string; icon: typeof Nfc }[] = [
    { id: 'phone_card', label: 'Phone Card', icon: Smartphone },
    { id: 'nfc_card', label: 'NFC Tag', icon: Nfc },
    { id: 'qr_ticket', label: 'QR Ticket', icon: QrCode },
    { id: 'open_payment', label: 'Open Payment', icon: CreditCard },
  ];

  return (
    <div className="space-y-6 animate-surface-enter">
      {/* Gate Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Gate reader console
            </h2>
            <button
              type="button"
              onClick={() => onToggleOffline(!offlineGateMode)}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors cursor-pointer ${
                offlineGateMode
                  ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300'
                  : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
              }`}
            >
              {offlineGateMode ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              {offlineGateMode ? 'Offline mode' : 'Online'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="gate-station" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Station
              </label>
              <select
                id="gate-station"
                value={stationCode}
                onChange={(e) => setStationCode(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
              >
                {PUTRAJAYA_STATIONS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Direction
              </p>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['entry', 'exit'] as GateDirection[]).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => setDirection(dir)}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      direction === dir
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {dir}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Method Tabs */}
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Credential type
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {methods.map((m) => {
                const Icon = m.icon;
                const active = method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMethod(m.id);
                      setLastResult(null);
                      setApduTrace(null);
                      if (m.id !== 'qr_ticket') stopCamera();
                    }}
                    className={`min-h-[48px] rounded-xl border px-2 py-2 flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-400 border-amber-500 text-slate-950 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="whitespace-nowrap">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Method Specific Input */}
          {(method === 'nfc_card' || method === 'phone_card') && (
            <div className="space-y-3">
              <div>
                <label htmlFor="gate-card-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Select registered card
                </label>
                <select
                  id="gate-card-select"
                  value={selectedCardUid}
                  onChange={(e) => {
                    setSelectedCardUid(e.target.value);
                    setCustomUid('');
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                >
                  {cards.map((c) => (
                    <option key={c.id} value={c.uid}>
                      {c.uid} — {c.label} ({formatSen(offlineGateMode ? c.lastKnownBalanceSen : c.balanceSen)}
                      {c.isBlocked ? ', Blocked' : ''}
                      {c.isActiveJourney ? `, In transit ${c.entryStationCode}` : ''})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="gate-custom-uid" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Or scan another card ID
                </label>
                <input
                  id="gate-custom-uid"
                  type="text"
                  value={customUid}
                  onChange={(e) => setCustomUid(e.target.value.toUpperCase())}
                  placeholder="Optional card UID (e.g. UNKNOWN1)"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 font-mono text-sm text-slate-900 dark:text-white"
                />
              </div>
              {method === 'phone_card' && (
                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  IsoDep AID {HCE_AID_HEX} · expects SW 9000
                </p>
              )}
            </div>
          )}

          {method === 'qr_ticket' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={cameraActive ? stopCamera : handleOpenCamera}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  {cameraActive ? 'Close camera' : 'Open QR camera'}
                </button>
              </div>
              {cameraActive && (
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="w-full max-h-48 rounded-2xl bg-slate-950 object-cover"
                />
              )}
              {cameraStatus && (
                <p className="text-xs text-slate-500 dark:text-slate-400">{cameraStatus}</p>
              )}
              <div>
                <label htmlFor="gate-qr-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Present QR ticket
                </label>
                {tickets.length === 0 ? (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    No QR tickets issued yet. Buy one from Tickets or the Kiosk first.
                  </p>
                ) : (
                  <select
                    id="gate-qr-select"
                    value={selectedTicketId}
                    onChange={(e) => setSelectedTicketId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                  >
                    {tickets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.id} — {t.payload.originCode}→{t.payload.destinationCode} ({t.status})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tamperQr}
                  onChange={(e) => setTamperQr(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Altered payload check (fails ECDSA signature)
              </label>
            </div>
          )}

          {method === 'open_payment' && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 p-4 text-xs space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white">
                {openPayment.maskedLabel}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Status: {openPayment.enabled ? (openPayment.simulateDecline ? 'Decline active' : 'Authorised') : 'Turned off'}
              </p>
              {openPayment.isActiveJourney && (
                <p className="text-amber-700 dark:text-amber-400">
                  Entered at {openPayment.entryStationCode} · fare charged on exit
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => handleProcessTap()}
            className="w-full min-h-[50px] rounded-xl bg-slate-900 dark:bg-amber-400 text-sm font-bold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-amber-300 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {busy ? 'Reading...' : `Present at ${stationCode} ${direction === 'entry' ? 'Entry' : 'Exit'} Gate`}
          </button>
        </div>

        {/* Giant OPEN / CLOSED Gate Display */}
        <div className="lg:col-span-6">
          <div
            className={`rounded-3xl min-h-[380px] p-8 flex flex-col items-center justify-center text-center border transition-colors ${
              !lastResult
                ? 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                : lastResult.outcome === 'open'
                ? 'bg-emerald-600 border-emerald-700 text-white'
                : 'bg-red-600 border-red-700 text-white'
            }`}
          >
            {!lastResult ? (
              <>
                <Nfc className="w-14 h-14 opacity-35" />
                <p className="mt-4 text-3xl font-bold tracking-tight">READY</p>
                <p className="mt-2 text-sm opacity-75">
                  {stationCode} {getStationByCode(stationCode)?.name} · {direction.toUpperCase()}
                </p>
              </>
            ) : (
              <>
                {lastResult.outcome === 'open' ? (
                  <CheckCircle2 className="w-16 h-16" />
                ) : (
                  <XCircle className="w-16 h-16" />
                )}
                <p className="mt-4 text-5xl font-extrabold tracking-tight">
                  {lastResult.outcome === 'open' ? 'OPEN' : 'CLOSED'}
                </p>
                <p className="mt-3 text-base font-medium max-w-md leading-relaxed">
                  {lastResult.reason}
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-6 text-sm font-mono tabular-nums opacity-95">
                  {lastResult.fareSen > 0 && (
                    <span>Fare: {formatSen(lastResult.fareSen)}</span>
                  )}
                  {lastResult.balanceAfterSen !== null && (
                    <span>Balance: {formatSen(lastResult.balanceAfterSen)}</span>
                  )}
                </div>

                {lastResult.suggestTopUp && (
                  <p className="mt-4 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold">
                    Please ask passenger to top up card balance.
                  </p>
                )}
                {lastResult.suggestFallback && (
                  <p className="mt-4 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold">
                    Fallback available: switch gate to NFC Tag, Phone Card, or QR Ticket.
                  </p>
                )}
              </>
            )}
          </div>

          {apduTrace && (
            <p className="mt-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all">
              {apduTrace}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
