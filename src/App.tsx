/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Home,
  MapPin,
  Moon,
  Sun,
  Ticket,
  TrainFront,
  User,
} from 'lucide-react';
import {
  createTransitCard,
  getActiveCard,
  issueSignedQrTicket,
  loadDatabaseSnapshot,
  persistAndReturn,
  recordGateTap,
  syncPendingGateRecords,
  toggleBlockCard,
  topUpCard,
  updateStaffPin,
  verifyStaffPin,
  type TransitDatabaseSnapshot,
} from './data/repository';
import { formatSen, getDisplayTicketStatus } from './domain/transitRules';
import type {
  AppSettings,
  FareType,
  GateDirection,
  GateEvaluationResult,
  GateMethod,
  OpenPaymentProfile,
  PassengerTab,
  QrTicket,
  UserProfile,
} from './domain/types';
import { PassengerHome } from './components/PassengerHome';
import { StationsView } from './components/StationsView';
import { TicketsView } from './components/TicketsView';
import { CardView } from './components/CardView';
import { AccountView } from './components/AccountView';
import { StaffMode } from './components/StaffMode';

const NAV_ITEMS: { id: PassengerTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'stations', label: 'Stations', icon: MapPin },
  { id: 'tickets', label: 'Tickets', icon: Ticket },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'account', label: 'Account', icon: User },
];

export default function App() {
  const [db, setDb] = useState<TransitDatabaseSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<PassengerTab>('home');
  const [staffUnlocked, setStaffUnlocked] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<QrTicket | null>(null);
  const [ticketOrigin, setTicketOrigin] = useState('PY01');
  const [ticketDestination, setTicketDestination] = useState('PY21');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    loadDatabaseSnapshot().then((loaded) => {
      if (mounted) {
        setDb(loaded);
        const home = loaded.userProfile.homeStationCode || 'PY21';
        setTicketOrigin(home);
        setTicketDestination(home === 'PY41' ? 'PY21' : 'PY41');
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Keep Tailwind dark class strictly synced with user preference
  useEffect(() => {
    const mode = db?.settings.theme ?? 'light';
    const root = document.documentElement;
    const apply = () => {
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = mode === 'dark' || (mode === 'system' && prefersDark);
      root.classList.toggle('dark', shouldBeDark);
    };
    apply();
    if (mode === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [db?.settings.theme]);

  // Auto-dismiss transient feedback toast
  useEffect(() => {
    if (!toast) return undefined;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const activeCard = useMemo(() => (db ? getActiveCard(db) : undefined), [db]);

  const activeTickets = useMemo(() => {
    if (!db) return [];
    const now = Date.now();
    return db.tickets.filter((t) => {
      const st = getDisplayTicketStatus(t, now);
      return st === 'active' || st === 'in_transit';
    });
  }, [db]);

  if (!db) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400 flex items-center justify-center text-slate-950">
            <TrainFront className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
            Loading Putrajaya Line...
          </p>
        </div>
      </div>
    );
  }

  const handleQuickTopUp = (amountSen: number, targetCardId?: string) => {
    const id = targetCardId ?? activeCard?.id;
    if (!id) return;
    const res = topUpCard(db, id, amountSen);
    if (res.error) {
      showToast(res.error);
      return;
    }
    setDb(res.snapshot);
    showToast(`Added ${formatSen(amountSen)} to your transit card.`);
  };

  const handleCreateCard = (params: {
    label: string;
    type: 'virtual' | 'nfc_tag';
    uid?: string;
    initialBalanceSen?: number;
  }) => {
    const res = createTransitCard(db, params);
    if (res.error) {
      showToast(res.error);
      return;
    }
    setDb(res.snapshot);
    showToast(`${res.card?.label ?? 'Card'} added.`);
  };

  const handleBuyTicket = async (
    originCode: string,
    destinationCode: string,
    fareType: FareType
  ) => {
    if (!activeCard) {
      showToast('Create a transit card first.');
      return;
    }
    const res = await issueSignedQrTicket(db, {
      originCode,
      destinationCode,
      fareType,
      source: 'app',
      payFromCardId: activeCard.id,
    });
    if (res.error) {
      showToast(res.error);
      return;
    }
    setDb(res.snapshot);
    if (res.ticket) {
      setSelectedTicket(res.ticket);
      showToast(`Ticket issued (${formatSen(res.ticket.payload.fareSen)}).`);
    }
  };

  const handleIssueKioskTicket = async (
    originCode: string,
    destinationCode: string,
    fareType: FareType
  ): Promise<QrTicket | undefined> => {
    const res = await issueSignedQrTicket(db, {
      originCode,
      destinationCode,
      fareType,
      source: 'kiosk',
    });
    if (res.error) {
      showToast(res.error);
      return undefined;
    }
    setDb(res.snapshot);
    return res.ticket;
  };

  const handleGateTap = async (params: {
    stationCode: string;
    direction: GateDirection;
    method: GateMethod;
    cardUid?: string;
    qrTicket?: QrTicket;
    tamperQr?: boolean;
  }): Promise<GateEvaluationResult> => {
    const res = await recordGateTap(db, params);
    setDb(res.snapshot);
    return res.result;
  };

  const handleSetHomeStation = (code: string) => {
    const next = persistAndReturn({
      ...db,
      userProfile: { ...db.userProfile, homeStationCode: code },
    });
    setDb(next);
    showToast(`Home station set to ${code}.`);
  };

  const handleUpdateProfile = (userProfile: UserProfile) => {
    setDb(persistAndReturn({ ...db, userProfile }));
  };

  const handleUpdateOpenPayment = (openPayment: OpenPaymentProfile) => {
    setDb(persistAndReturn({ ...db, openPayment }));
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setDb(persistAndReturn({ ...db, settings }));
  };

  const handleToggleThemeQuick = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    handleUpdateSettings({
      ...db.settings,
      theme: isCurrentlyDark ? 'light' : 'dark',
    });
  };

  const handleBuyFromStation = (origin: string, destination: string) => {
    setTicketOrigin(origin);
    setTicketDestination(destination);
    setActiveTab('tickets');
  };

  const handleSyncNow = () => {
    const res = syncPendingGateRecords(db);
    setDb(res.snapshot);
    showToast(`Synced ${res.syncedCount} ${res.syncedCount === 1 ? 'record' : 'records'}.`);
  };

  const handleToggleBlock = (cardUid: string, blocked: boolean) => {
    setDb(toggleBlockCard(db, cardUid, blocked));
    showToast(blocked ? `Blocked card ${cardUid}.` : `Unblocked card ${cardUid}.`);
  };

  const handleChangeStaffPin = async (newPin: string) => {
    const next = await updateStaffPin(db, newPin);
    setDb(next);
    showToast('Staff PIN updated.');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Material 3 Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 sticky top-0 h-screen px-4 py-6 justify-between">
        <div className="space-y-8">
          <div className="flex items-center gap-3 px-2">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <TrainFront className="w-5 h-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Putrajaya Line
            </span>
          </div>

          <nav className="space-y-1.5" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = !staffUnlocked && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setStaffUnlocked(false);
                    setActiveTab(item.id);
                  }}
                  className={`w-full min-h-[46px] rounded-xl px-3.5 flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-400/20 text-amber-950 dark:bg-amber-400/20 dark:text-amber-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 px-2 flex items-center justify-between">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {staffUnlocked ? 'Staff view' : 'PY01 – PY41'}
          </span>
          <button
            type="button"
            onClick={handleToggleThemeQuick}
            aria-label="Toggle light or dark theme"
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Sun className="w-4 h-4 hidden dark:block" />
            <Moon className="w-4 h-4 block dark:hidden" />
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Mobile Top App Bar (<= 52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 flex items-center justify-between bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <TrainFront className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Putrajaya Line
            </span>
          </div>
          <button
            type="button"
            onClick={handleToggleThemeQuick}
            aria-label="Toggle light or dark theme"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Sun className="w-4 h-4 hidden dark:block" />
            <Moon className="w-4 h-4 block dark:hidden" />
          </button>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-10">
          {staffUnlocked ? (
            <StaffMode
              db={db}
              onExit={() => setStaffUnlocked(false)}
              onIssueKioskTicket={handleIssueKioskTicket}
              onToggleOffline={(offline) =>
                handleUpdateSettings({ ...db.settings, offlineGateMode: offline })
              }
              onGateTap={handleGateTap}
              onSyncNow={handleSyncNow}
              onToggleBlockCard={handleToggleBlock}
              onChangeStaffPin={handleChangeStaffPin}
            />
          ) : (
            <>
              {activeTab === 'home' && (
                <PassengerHome
                  activeCard={activeCard}
                  userProfile={db.userProfile}
                  recentTrips={db.trips}
                  activeTicketCount={activeTickets.length}
                  latestActiveTicket={activeTickets[0]}
                  onNavigate={setActiveTab}
                  onQuickTopUp={(sen) => handleQuickTopUp(sen)}
                  onOpenTicket={(ticket) => {
                    setSelectedTicket(ticket);
                    setActiveTab('tickets');
                  }}
                />
              )}

              {activeTab === 'stations' && (
                <StationsView
                  homeStationCode={db.userProfile.homeStationCode}
                  onBuyFromStation={handleBuyFromStation}
                  onSetHomeStation={handleSetHomeStation}
                />
              )}

              {activeTab === 'tickets' && (
                <TicketsView
                  tickets={db.tickets}
                  activeCard={activeCard}
                  defaultFareType={db.userProfile.defaultFareType}
                  initialOrigin={ticketOrigin}
                  initialDestination={ticketDestination}
                  selectedTicket={selectedTicket}
                  onSelectTicket={setSelectedTicket}
                  onBuyTicket={handleBuyTicket}
                />
              )}

              {activeTab === 'card' && (
                <CardView
                  cards={db.cards}
                  activeCardId={db.activeCardId}
                  homeStationCode={db.userProfile.homeStationCode}
                  hceEnabled={db.settings.hceEnabled}
                  transactions={db.walletTransactions}
                  onSelectActiveCard={(cardId) =>
                    setDb(persistAndReturn({ ...db, activeCardId: cardId }))
                  }
                  onTopUp={(cardId, sen) => handleQuickTopUp(sen, cardId)}
                  onCreateCard={handleCreateCard}
                  onSetHomeStation={handleSetHomeStation}
                  onToggleHce={(enabled) =>
                    handleUpdateSettings({ ...db.settings, hceEnabled: enabled })
                  }
                />
              )}

              {activeTab === 'account' && (
                <AccountView
                  userProfile={db.userProfile}
                  openPayment={db.openPayment}
                  settings={db.settings}
                  onUpdateProfile={handleUpdateProfile}
                  onUpdateOpenPayment={handleUpdateOpenPayment}
                  onUpdateSettings={handleUpdateSettings}
                  onNavigate={setActiveTab}
                  onVerifyStaffPin={(pin) => verifyStaffPin(db, pin)}
                  onUnlockStaffMode={() => setStaffUnlocked(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (62px height; 52+62=114px = 13.5% of 844px viewport) */}
      <nav
        aria-label="Bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[62px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = !staffUnlocked && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setStaffUnlocked(false);
                setActiveTab(item.id);
              }}
              className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'text-amber-700 dark:text-amber-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-tight whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Non-intrusive Transient Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-slate-900 dark:bg-white px-5 py-3 text-sm font-medium text-white dark:text-slate-950 shadow-xl whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
