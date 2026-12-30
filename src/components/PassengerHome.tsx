import { useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  MapPin,
  Plus,
  QrCode,
  Ticket,
  TrainFront,
  Wallet,
} from 'lucide-react';
import { getStationByCode } from '../domain/stations';
import { formatSen, MIN_ENTRY_BALANCE_SEN } from '../domain/transitRules';
import type {
  PassengerTab,
  QrTicket,
  TransitCard,
  TripRecord,
  UserProfile,
} from '../domain/types';

interface PassengerHomeProps {
  activeCard: TransitCard | undefined;
  userProfile: UserProfile;
  recentTrips: TripRecord[];
  activeTicketCount: number;
  latestActiveTicket: QrTicket | undefined;
  onNavigate: (tab: PassengerTab) => void;
  onQuickTopUp: (amountSen: number) => void;
  onOpenTicket: (ticket: QrTicket) => void;
}

const TRAIN_HERO_IMAGE = '/src/assets/images/mrt_putrajaya_train_1798629396484.jpg';
const QUICK_AMOUNTS = [1000, 2000, 5000, 10000];

export function PassengerHome({
  activeCard,
  userProfile,
  recentTrips,
  activeTicketCount,
  latestActiveTicket,
  onNavigate,
  onQuickTopUp,
  onOpenTicket,
}: PassengerHomeProps) {
  const [showTopUp, setShowTopUp] = useState(false);
  const [customAmountRm, setCustomAmountRm] = useState('');
  const [topUpError, setTopUpError] = useState<string | null>(null);
  const [heroError, setHeroError] = useState(false);

  const homeStation = getStationByCode(userProfile.homeStationCode);
  const isLowBalance = activeCard ? activeCard.balanceSen < MIN_ENTRY_BALANCE_SEN : false;

  const handleCustomTopUp = () => {
    const parsed = Number.parseFloat(customAmountRm);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setTopUpError('Enter a valid amount in RM.');
      return;
    }
    const sen = Math.round(parsed * 100);
    if (sen < 100) {
      setTopUpError('Minimum top up is RM 1.00.');
      return;
    }
    if (sen > 50000) {
      setTopUpError('Maximum single top up is RM 500.00.');
      return;
    }
    setTopUpError(null);
    onQuickTopUp(sen);
    setCustomAmountRm('');
    setShowTopUp(false);
  };

  const formatTime = (ms: number) =>
    new Date(ms).toLocaleDateString('en-MY', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div className="space-y-6 animate-surface-enter">
      {/* Hero Banner Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 relative overflow-hidden rounded-3xl bg-slate-900 text-white min-h-[220px] lg:min-h-[252px] flex flex-col justify-end">
          {!heroError ? (
            <img
              src={TRAIN_HERO_IMAGE}
              alt="MRT Putrajaya Line train gliding along an elevated viaduct over Kuala Lumpur"
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-amber-700 via-slate-900 to-slate-950 flex items-center justify-center">
              <TrainFront className="w-16 h-16 text-amber-300/40" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/60 to-slate-950/35" />
          <div className="relative z-10 p-6 sm:p-7">
            <p className="text-xs font-semibold text-amber-300 tracking-wide">
              Putrajaya Line<span className="hidden sm:inline"> · Kwasa Damansara to Putrajaya Sentral</span>
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Good day, {userProfile.fullName.split(' ')[0]}
            </h1>
            <p className="mt-2 text-sm text-slate-200 max-w-lg">
              Home station: {homeStation ? `${homeStation.code} ${homeStation.name}` : userProfile.homeStationCode} · 36 stations
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('tickets')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Ticket className="w-4 h-4" />
                Buy Ticket
              </button>
              <button
                type="button"
                onClick={() => onNavigate('stations')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white/15 backdrop-blur-md px-4 py-2.5 text-sm font-medium text-white hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MapPin className="w-4 h-4" />
                Explore Stations
              </button>
            </div>
          </div>
        </div>

        {/* Active Card Balance Panel */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                {activeCard ? activeCard.label : 'No active card'}
              </span>
              {activeCard && (
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeCard.uid}
                </span>
              )}
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {activeCard ? formatSen(activeCard.balanceSen) : 'RM 0.00'}
              </span>
            </div>

            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {activeCard?.isBlocked
                ? 'This card is currently blocked.'
                : activeCard?.isActiveJourney
                ? `In transit from ${activeCard.entryStationCode ?? 'station'}`
                : isLowBalance
                ? 'Balance below RM 5.00 minimum entry requirement.'
                : 'Ready to tap at any Putrajaya Line gate.'}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowTopUp((prev) => !prev)}
              disabled={!activeCard}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-amber-400 px-4 py-2.5 text-sm font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-amber-300 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Quick Top Up
            </button>
            <button
              type="button"
              onClick={() => onNavigate('card')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              Manage Card
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Quick Top Up Tray */}
      {showTopUp && activeCard && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 animate-surface-enter">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Top up {activeCard.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Simulated balance only. Instant credit to your selected card.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTopUp(false)}
              className="min-h-[40px] px-3 text-sm font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {QUICK_AMOUNTS.map((sen) => (
              <button
                key={sen}
                type="button"
                onClick={() => {
                  onQuickTopUp(sen);
                  setShowTopUp(false);
                }}
                className="min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-4 text-sm font-semibold text-slate-900 dark:text-white hover:border-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors tabular-nums cursor-pointer"
              >
                + {formatSen(sen)}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
            <label className="sr-only" htmlFor="home-custom-topup">
              Custom top up amount in RM
            </label>
            <input
              id="home-custom-topup"
              type="number"
              min="1"
              max="500"
              step="0.50"
              value={customAmountRm}
              onChange={(e) => {
                setCustomAmountRm(e.target.value);
                setTopUpError(null);
              }}
              placeholder="Other amount (RM)"
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 tabular-nums"
            />
            <button
              type="button"
              onClick={handleCustomTopUp}
              className="min-h-[44px] rounded-xl bg-amber-400 px-5 text-sm font-semibold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              Add Funds
            </button>
          </div>
          {topUpError && (
            <p className="mt-2 text-xs text-red-600 dark:text-red-400">{topUpError}</p>
          )}
        </div>
      )}

      {/* Active Tickets Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('tickets')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 hover:border-amber-400 dark:hover:border-amber-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Active QR tickets</span>
            <QrCode className="w-4 h-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {activeTicketCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {latestActiveTicket
              ? `${latestActiveTicket.payload.originCode} to ${latestActiveTicket.payload.destinationCode}`
              : 'Tap to purchase a signed QR ticket'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stations')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 hover:border-amber-400 dark:hover:border-amber-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Stations on line</span>
            <MapPin className="w-4 h-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">36</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            PY01 to PY41 · Check fares &amp; details
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('account')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 hover:border-amber-400 dark:hover:border-amber-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Completed trips</span>
            <Wallet className="w-4 h-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {recentTrips.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Default fare: {userProfile.defaultFareType === 'concession' ? 'Concession' : userProfile.defaultFareType === 'cash' ? 'Cash' : 'Card'}
          </p>
        </button>
      </div>

      {/* Latest Active Ticket Spotlight */}
      {latestActiveTicket && (
        <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
              {latestActiveTicket.status === 'in_transit' ? 'In transit' : 'Ready to scan'} · {formatSen(latestActiveTicket.payload.fareSen)}
            </p>
            <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
              {latestActiveTicket.payload.originCode} {getStationByCode(latestActiveTicket.payload.originCode)?.name}{' '}
              <span aria-hidden="true" className="text-slate-400">→</span>{' '}
              {latestActiveTicket.payload.destinationCode} {getStationByCode(latestActiveTicket.payload.destinationCode)?.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenTicket(latestActiveTicket)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-amber-400 px-4 py-2 text-sm font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            Show QR
          </button>
        </div>
      )}

      {/* Recent Trips */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Recent trips</h2>
          <button
            type="button"
            onClick={() => onNavigate('card')}
            className="text-sm font-medium text-amber-700 dark:text-amber-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            Full history
          </button>
        </div>

        {recentTrips.length === 0 ? (
          <div className="py-10 text-center">
            <TrainFront className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
              No trips recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tap in with your card or buy a QR ticket to start travelling.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTrips.slice(0, 5).map((trip) => {
              const origin = getStationByCode(trip.originCode);
              const dest = getStationByCode(trip.destinationCode);
              const methodLabel =
                trip.method === 'qr_ticket'
                  ? 'QR ticket'
                  : trip.method === 'phone_card'
                  ? 'Phone card'
                  : trip.method === 'open_payment'
                  ? 'Open payment'
                  : 'Transit card';
              return (
                <div
                  key={trip.id}
                  className="py-4 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <span className="truncate">{origin?.name ?? trip.originCode}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{dest?.name ?? trip.destinationCode}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{trip.originCode}–{trip.destinationCode}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{methodLabel}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTime(trip.completedAtMs)}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                      {formatSen(trip.fareSen)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
