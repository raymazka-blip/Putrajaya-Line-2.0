import { useState } from 'react';
import {
  BarChart3,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  ScanLine,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  FareType,
  GateDirection,
  GateEvaluationResult,
  GateMethod,
  QrTicket,
  StaffTab,
} from '../domain/types';
import type { TransitDatabaseSnapshot } from '../data/repository';
import { KioskView } from './staff/KioskView';
import { GateView } from './staff/GateView';
import { OperationsView } from './staff/OperationsView';
import { SecurityView } from './staff/SecurityView';

interface StaffModeProps {
  db: TransitDatabaseSnapshot;
  onExit: () => void;
  onIssueKioskTicket: (
    originCode: string,
    destinationCode: string,
    fareType: FareType
  ) => Promise<QrTicket | undefined>;
  onToggleOffline: (offline: boolean) => void;
  onGateTap: (params: {
    stationCode: string;
    direction: GateDirection;
    method: GateMethod;
    cardUid?: string;
    qrTicket?: QrTicket;
    tamperQr?: boolean;
  }) => Promise<GateEvaluationResult>;
  onSyncNow: () => void;
  onToggleBlockCard: (cardUid: string, blocked: boolean) => void;
  onChangeStaffPin: (newPin: string) => Promise<void>;
}

export function StaffMode({
  db,
  onExit,
  onIssueKioskTicket,
  onToggleOffline,
  onGateTap,
  onSyncNow,
  onToggleBlockCard,
  onChangeStaffPin,
}: StaffModeProps) {
  const [tab, setTab] = useState<StaffTab>('gate');
  const [showChangePin, setShowChangePin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);

  const tabs: { id: StaffTab; label: string; icon: typeof ScanLine }[] = [
    { id: 'kiosk', label: 'Kiosk', icon: MonitorSmartphone },
    { id: 'gate', label: 'Gate', icon: ScanLine },
    { id: 'operations', label: 'Operations', icon: BarChart3 },
    { id: 'security', label: 'Security', icon: ShieldCheck },
  ];

  const handleSavePin = async () => {
    if (!/^\d{4}$/.test(newPin)) {
      setPinMsg('Enter exactly 4 digits.');
      return;
    }
    await onChangeStaffPin(newPin);
    setNewPin('');
    setPinMsg(null);
    setShowChangePin(false);
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      {/* Staff Mode Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
            Putrajaya Line · Staff Console
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Station Operations
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowChangePin(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Change PIN
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-800 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Exit staff mode
          </button>
        </div>
      </div>

      {/* Staff Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 w-fit">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-amber-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'kiosk' && (
        <KioskView
          defaultOriginCode={db.userProfile.homeStationCode}
          onIssueKioskTicket={onIssueKioskTicket}
        />
      )}
      {tab === 'gate' && (
        <GateView
          cards={db.cards}
          tickets={db.tickets}
          openPayment={db.openPayment}
          offlineGateMode={db.settings.offlineGateMode}
          hceEnabled={db.settings.hceEnabled}
          onToggleOffline={onToggleOffline}
          onGateTap={onGateTap}
        />
      )}
      {tab === 'operations' && (
        <OperationsView
          sampleOperations={db.sampleOperations}
          liveGateRecords={db.gateRecords}
        />
      )}
      {tab === 'security' && (
        <SecurityView
          gateRecords={db.gateRecords}
          cards={db.cards}
          blockedCardUids={db.blockedCardUids}
          onSyncNow={onSyncNow}
          onToggleBlockCard={onToggleBlockCard}
        />
      )}

      {showChangePin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-pin-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          onClick={() => setShowChangePin(false)}
        >
          <div
            className="w-full max-w-xs rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="change-pin-title" className="text-base font-bold text-slate-900 dark:text-white">
                Update staff PIN
              </h2>
              <button
                type="button"
                aria-label="Close change PIN dialog"
                onClick={() => setShowChangePin(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label htmlFor="new-staff-pin" className="sr-only">
              New 4-digit PIN
            </label>
            <input
              id="new-staff-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              onChange={(e) => {
                setNewPin(e.target.value.replace(/\D/g, ''));
                setPinMsg(null);
              }}
              placeholder="4-digit PIN"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-center font-mono text-lg tracking-widest text-slate-900 dark:text-white"
            />
            {pinMsg && <p className="text-xs text-red-600 dark:text-red-400">{pinMsg}</p>}
            <button
              type="button"
              onClick={handleSavePin}
              className="w-full min-h-[44px] rounded-xl bg-amber-400 text-sm font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              Save PIN
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
