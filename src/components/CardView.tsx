import { useState } from 'react';
import {
  CreditCard,
  Nfc,
  Plus,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { PUTRAJAYA_STATIONS, getStationByCode } from '../domain/stations';
import { HCE_AID_HEX, buildIsoDepSelectApdu, formatSen } from '../domain/transitRules';
import type { TransitCard, WalletTransaction } from '../domain/types';

interface CardViewProps {
  cards: TransitCard[];
  activeCardId: string | null;
  homeStationCode: string;
  hceEnabled: boolean;
  transactions: WalletTransaction[];
  onSelectActiveCard: (cardId: string) => void;
  onTopUp: (cardId: string, amountSen: number) => void;
  onCreateCard: (params: { label: string; type: 'virtual' | 'nfc_tag'; uid?: string; initialBalanceSen?: number }) => void;
  onSetHomeStation: (code: string) => void;
  onToggleHce: (enabled: boolean) => void;
}

const TOP_UP_OPTIONS = [1000, 2000, 5000, 10000];

export function CardView({
  cards,
  activeCardId,
  homeStationCode,
  hceEnabled,
  transactions,
  onSelectActiveCard,
  onTopUp,
  onCreateCard,
  onSetHomeStation,
  onToggleHce,
}: CardViewProps) {
  const activeCard = cards.find((c) => c.id === activeCardId) ?? cards[0];
  const [showAddForm, setShowAddForm] = useState<'virtual' | 'nfc_tag' | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newUid, setNewUid] = useState('');
  const [nfcNotice, setNfcNotice] = useState<string | null>(null);
  const [topUpCustom, setTopUpCustom] = useState('');
  const [topUpError, setTopUpError] = useState<string | null>(null);

  const cardHistory = activeCard
    ? transactions.filter((t) => t.cardId === activeCard.id)
    : [];

  const handleScanNfcAttempt = async () => {
    setShowAddForm('nfc_tag');
    if (typeof window !== 'undefined' && 'NDEFReader' in window) {
      setNfcNotice('Hold an NFC tag near your device, or enter the tag ID below.');
      try {
        // Safe feature-detected read attempt; never throws unhandled error
        const Reader = (window as unknown as { NDEFReader: new () => { scan: () => Promise<void>; onreading?: (ev: { serialNumber?: string }) => void } }).NDEFReader;
        const reader = new Reader();
        reader.onreading = (event) => {
          if (event.serialNumber) {
            setNewUid(event.serialNumber.replace(/:/g, '').toUpperCase().slice(0, 8));
            setNfcNotice('Tag detected and filled below.');
          }
        };
        await reader.scan();
      } catch {
        setNfcNotice('NFC permission is unavailable in this browser. Enter a tag ID below to register.');
      }
    } else {
      setNfcNotice('NFC hardware is not available on this device. Enter a tag ID manually to register.');
    }
  };

  const handleCreateSubmit = () => {
    if (!showAddForm) return;
    const clean = newLabel.trim() || (showAddForm === 'virtual' ? 'Virtual Card' : 'My NFC Tag');
    onCreateCard({
      label: clean,
      type: showAddForm,
      uid: showAddForm === 'nfc_tag' ? newUid : undefined,
      initialBalanceSen: showAddForm === 'virtual' ? 1000 : 500,
    });
    setNewLabel('');
    setNewUid('');
    setNfcNotice(null);
    setShowAddForm(null);
  };

  const handleCustomTopUp = () => {
    if (!activeCard) return;
    const parsed = Number.parseFloat(topUpCustom);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 500) {
      setTopUpError('Enter an amount between RM 1.00 and RM 500.00.');
      return;
    }
    setTopUpError(null);
    onTopUp(activeCard.id, Math.round(parsed * 100));
    setTopUpCustom('');
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Transit Card
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage virtual cards, NFC tags, and phone tap-to-pay emulation.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setNfcNotice(null);
              setShowAddForm('virtual');
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-slate-900 dark:bg-amber-400 px-4 text-sm font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-amber-300 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Virtual Card
          </button>
          <button
            type="button"
            onClick={handleScanNfcAttempt}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Nfc className="w-4 h-4" />
            Register NFC Tag
          </button>
        </div>
      </div>

      {/* Add Card Form */}
      {showAddForm && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 animate-surface-enter">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {showAddForm === 'virtual' ? 'Create virtual transit card' : 'Register NFC transit tag'}
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(null)}
              className="text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
          {nfcNotice && (
            <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 rounded-xl px-3.5 py-2.5">
              {nfcNotice}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-card-label" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Card label
              </label>
              <input
                id="new-card-label"
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder={showAddForm === 'virtual' ? 'Weekday Commute' : 'Keychain NFC Tag'}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            {showAddForm === 'nfc_tag' && (
              <div>
                <label htmlFor="new-card-uid" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Tag ID (8 hex characters, optional)
                </label>
                <input
                  id="new-card-uid"
                  type="text"
                  maxLength={8}
                  value={newUid}
                  onChange={(e) => setNewUid(e.target.value.toUpperCase())}
                  placeholder="E.g. 9C44B102"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleCreateSubmit}
            className="min-h-[44px] rounded-xl bg-amber-400 px-5 text-sm font-semibold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer"
          >
            {showAddForm === 'virtual' ? 'Create card (starts with RM 10.00)' : 'Save NFC tag (starts with RM 5.00)'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Card Showcase + Switcher */}
        <div className="lg:col-span-5 space-y-4">
          {activeCard && (
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 dark:from-amber-500/20 dark:via-slate-900 dark:to-slate-950 text-white border border-slate-700/60 dark:border-amber-500/30 p-6 min-h-[210px] flex flex-col justify-between shadow-lg">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-amber-300">
                    MRT Putrajaya Line · {activeCard.type === 'nfc_tag' ? 'NFC tag' : 'Virtual card'}
                  </p>
                  <h2 className="mt-1 text-lg font-bold tracking-tight">{activeCard.label}</h2>
                </div>
                <Nfc className="w-5 h-5 text-amber-300/90" />
              </div>

              <div className="my-4">
                <p className="text-xs text-slate-300">Available balance</p>
                <p className="text-4xl font-bold tracking-tight tabular-nums">
                  {formatSen(activeCard.balanceSen)}
                </p>
              </div>

              <div className="flex items-end justify-between text-xs text-slate-300">
                <span className="font-mono tracking-wider">{activeCard.uid}</span>
                <span>
                  {activeCard.isBlocked
                    ? 'Blocked'
                    : activeCard.isActiveJourney
                    ? `Entered at ${activeCard.entryStationCode}`
                    : 'Active'}
                </span>
              </div>
            </div>
          )}

          {/* Card Selector List */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Your registered cards</p>
            {cards.map((card) => {
              const selected = activeCard?.id === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onSelectActiveCard(card.id)}
                  className={`w-full text-left rounded-2xl border px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-amber-50 dark:bg-amber-500/12 border-amber-400 dark:border-amber-500/60'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {card.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{card.uid}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{card.type === 'nfc_tag' ? 'NFC tag' : 'Virtual'}</span>
                      {card.isBlocked ? ' · Blocked' : ''}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                    {formatSen(card.balanceSen)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Phone Card Emulation (HCE) */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Phone as transit card
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Host Card Emulation uses your active card at Putrajaya Line gates.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hceEnabled}
                aria-label="Toggle phone card emulation"
                onClick={() => onToggleHce(!hceEnabled)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  hceEnabled ? 'bg-amber-400' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    hceEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400 space-y-1">
              <p>AID: {HCE_AID_HEX}</p>
              <p className="truncate">SELECT APDU: {buildIsoDepSelectApdu(HCE_AID_HEX)}</p>
            </div>
          </div>
        </div>

        {/* Top Up, Home Station & History */}
        <div className="lg:col-span-7 space-y-6">
          {/* Top Up & Home Station */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-5">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Top up balance
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TOP_UP_OPTIONS.map((sen) => (
                <button
                  key={sen}
                  type="button"
                  disabled={!activeCard}
                  onClick={() => activeCard && onTopUp(activeCard.id, sen)}
                  className="min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 text-sm font-semibold text-slate-900 dark:text-white hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 disabled:opacity-40 transition-colors tabular-nums cursor-pointer"
                >
                  + {formatSen(sen)}
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label htmlFor="card-custom-topup" className="sr-only">
                Custom top up in RM
              </label>
              <input
                id="card-custom-topup"
                type="number"
                min="1"
                max="500"
                step="0.50"
                value={topUpCustom}
                onChange={(e) => {
                  setTopUpCustom(e.target.value);
                  setTopUpError(null);
                }}
                placeholder="Custom amount (RM 1 – RM 500)"
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm text-slate-900 dark:text-white tabular-nums"
              />
              <button
                type="button"
                disabled={!activeCard}
                onClick={handleCustomTopUp}
                className="min-h-[44px] rounded-xl bg-amber-400 px-5 text-sm font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                Top Up
              </button>
            </div>
            {topUpError && <p className="text-xs text-red-600 dark:text-red-400">{topUpError}</p>}

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <label htmlFor="card-home-station" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Home station ({getStationByCode(homeStationCode)?.name ?? homeStationCode})
              </label>
              <select
                id="card-home-station"
                value={homeStationCode}
                onChange={(e) => onSetHomeStation(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white"
              >
                {PUTRAJAYA_STATIONS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Card Transaction History */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Card history
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {cardHistory.length} entries
              </span>
            </div>

            {cardHistory.length === 0 ? (
              <div className="py-10 text-center">
                <Wallet className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  No transactions on this card yet.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
                {cardHistory.map((tx) => {
                  const isCredit = tx.amountSen >= 0;
                  return (
                    <div key={tx.uuid} className="py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {tx.description}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {new Date(tx.createdAtMs).toLocaleDateString('en-MY', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-mono text-[11px]">{tx.uuid.slice(0, 8)}</span>
                        </p>
                      </div>
                      <span
                        className={`text-sm font-semibold tabular-nums shrink-0 ${
                          isCredit
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isCredit ? '+' : ''}
                        {formatSen(tx.amountSen)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
