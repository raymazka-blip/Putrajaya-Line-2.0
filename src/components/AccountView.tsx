import { useState } from 'react';
import {
  ChevronRight,
  CreditCard,
  Info,
  Lock,
  Moon,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import { PUTRAJAYA_STATIONS } from '../domain/stations';
import { formatSen } from '../domain/transitRules';
import type {
  AppSettings,
  FareType,
  OpenPaymentProfile,
  PassengerTab,
  ThemeMode,
  UserProfile,
} from '../domain/types';

interface AccountViewProps {
  userProfile: UserProfile;
  openPayment: OpenPaymentProfile;
  settings: AppSettings;
  onUpdateProfile: (next: UserProfile) => void;
  onUpdateOpenPayment: (next: OpenPaymentProfile) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onNavigate: (tab: PassengerTab) => void;
  onVerifyStaffPin: (pin: string) => Promise<boolean>;
  onUnlockStaffMode: () => void;
}

const AVATAR_IMAGE = '/src/assets/images/mrt_commuter_avatar_1798629396684.jpg';

export function AccountView({
  userProfile,
  openPayment,
  settings,
  onUpdateProfile,
  onUpdateOpenPayment,
  onUpdateSettings,
  onNavigate,
  onVerifyStaffPin,
  onUnlockStaffMode,
}: AccountViewProps) {
  const [section, setSection] = useState<'profile' | 'open_payment' | 'privacy' | 'settings' | 'about'>('profile');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  const handlePinDigit = (digit: string) => {
    if (pinInput.length >= 4) return;
    setPinError(null);
    setPinInput((prev) => prev + digit);
  };

  const handlePinBackspace = () => {
    setPinError(null);
    setPinInput((prev) => prev.slice(0, -1));
  };

  const handlePinSubmit = async () => {
    if (pinInput.length < 4) {
      setPinError('Enter a 4-digit staff PIN.');
      return;
    }
    setCheckingPin(true);
    try {
      const ok = await onVerifyStaffPin(pinInput);
      if (ok) {
        setPinInput('');
        setPinError(null);
        setShowPinModal(false);
        onUnlockStaffMode();
      } else {
        setPinError('Incorrect PIN. Please try again.');
        setPinInput('');
      }
    } finally {
      setCheckingPin(false);
    }
  };

  const navItems: { id: typeof section; label: string; icon: typeof User }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'open_payment', label: 'Open payment', icon: CreditCard },
    { id: 'privacy', label: 'Privacy', icon: Shield },
    { id: 'settings', label: 'Settings', icon: settings.theme === 'dark' ? Moon : Sun },
    { id: 'about', label: 'About', icon: Info },
  ];

  return (
    <div className="space-y-6 animate-surface-enter">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Account
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Profile, account-based open payment, privacy, and app preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Account Navigation */}
        <div className="lg:col-span-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-4">
          <div className="flex items-center gap-3.5 px-2 pt-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            {!avatarFailed ? (
              <img
                src={AVATAR_IMAGE}
                alt={userProfile.fullName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-12 h-12 rounded-2xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 font-bold flex items-center justify-center shrink-0">
                {userProfile.fullName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {userProfile.fullName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {userProfile.email}
              </p>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Account sections">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full min-h-[44px] rounded-xl px-3.5 flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="inline-flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-50" />
                </button>
              );
            })}
          </nav>
        </div>

        {/* Detail Pane */}
        <div className="lg:col-span-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-6">
          {section === 'profile' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Profile</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Personal details stored locally on this device.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Full name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    value={userProfile.fullName}
                    onChange={(e) => onUpdateProfile({ ...userProfile, fullName: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="profile-email" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Email address
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    value={userProfile.email}
                    onChange={(e) => onUpdateProfile({ ...userProfile, email: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="profile-home" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Home station
                  </label>
                  <select
                    id="profile-home"
                    value={userProfile.homeStationCode}
                    onChange={(e) => onUpdateProfile({ ...userProfile, homeStationCode: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white"
                  >
                    {PUTRAJAYA_STATIONS.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="profile-fare" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Default fare type
                  </label>
                  <select
                    id="profile-fare"
                    value={userProfile.defaultFareType}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...userProfile,
                        defaultFareType: e.target.value as FareType,
                      })
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="card">Card (standard)</option>
                    <option value="cash">Cash (rounded up to 10 sen)</option>
                    <option value="concession">Concession (50% off card)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {section === 'open_payment' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Account-based open payment
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Use a simulated payment token at gates. Fare is calculated and charged at exit only.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {openPayment.maskedLabel}
                    </p>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Token ID: {openPayment.tokenId}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={openPayment.enabled}
                    aria-label="Enable open payment token"
                    onClick={() =>
                      onUpdateOpenPayment({ ...openPayment, enabled: !openPayment.enabled })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      openPayment.enabled ? 'bg-amber-400' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        openPayment.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {openPayment.isActiveJourney && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    Active trip started at {openPayment.entryStationCode}. Fare will settle on exit.
                  </p>
                )}

                {openPayment.lastChargedFareSen !== null && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Last exit charge: <span className="font-semibold text-slate-900 dark:text-white tabular-nums">{formatSen(openPayment.lastChargedFareSen)}</span>
                  </p>
                )}
              </div>

              <div className="flex items-start justify-between gap-4 py-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Issuer decline handling
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    When enabled, exit or entry charges return a decline so you can verify fallback to Card or QR.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={openPayment.simulateDecline}
                  aria-label="Toggle issuer decline response"
                  onClick={() =>
                    onUpdateOpenPayment({
                      ...openPayment,
                      simulateDecline: !openPayment.simulateDecline,
                    })
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    openPayment.simulateDecline ? 'bg-red-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      openPayment.simulateDecline ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {openPayment.lastStatusMessage && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-4 space-y-3">
                  <p className="text-xs font-medium text-slate-800 dark:text-amber-200">
                    {openPayment.lastStatusMessage}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('card')}
                      className="min-h-[38px] rounded-lg bg-slate-900 dark:bg-amber-400 px-3.5 text-xs font-semibold text-white dark:text-slate-950 cursor-pointer"
                    >
                      Switch to Transit Card
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('tickets')}
                      className="min-h-[38px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-medium text-slate-900 dark:text-white cursor-pointer"
                    >
                      Buy QR Ticket
                    </button>
                  </div>
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400">
                No real Touch 'n Go or bank cards are ever read or requested.
              </p>
            </div>
          )}

          {section === 'privacy' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Privacy</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  All trip history, cards, and keys stay strictly on this device.
                </p>
              </div>
              <div className="flex items-start justify-between gap-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Anonymous usage summary
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Share aggregated station demand counts without personal identifiers.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.privacyShareUsage}
                  aria-label="Toggle anonymous usage summary"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      privacyShareUsage: !settings.privacyShareUsage,
                    })
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    settings.privacyShareUsage ? 'bg-amber-400' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      settings.privacyShareUsage ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <div>
                <label htmlFor="privacy-retention" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Local history retention
                </label>
                <select
                  id="privacy-retention"
                  value={settings.privacyKeepHistoryDays}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      privacyKeepHistoryDays: Number(e.target.value),
                    })
                  }
                  className="w-full sm:w-64 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white"
                >
                  <option value={30}>30 days</option>
                  <option value={90}>90 days</option>
                  <option value={180}>180 days</option>
                  <option value={365}>1 year</option>
                </select>
              </div>
            </div>
          )}

          {section === 'settings' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Settings</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Appearance and station access options.
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                  Appearance
                </p>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 max-w-sm">
                  {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, theme: mode })}
                      className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                        settings.theme === mode
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setPinInput('');
                    setPinError(null);
                    setShowPinModal(true);
                  }}
                  className="w-full min-h-[56px] rounded-2xl border border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 text-left">
                    <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Staff access
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Kiosk, gate reader, operations, and security
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              </div>
            </div>
          )}

          {section === 'about' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">About</h2>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-2">
                  Putrajaya Line provides route information, fare estimates, signed QR tickets, and transit card management across all 36 stations from Kwasa Damansara to Putrajaya Sentral.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <p>Demo - not an official app</p>
                <p>All balances, coins, notes, and payment tokens are simulated.</p>
                <p>Default staff PIN: 2026</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Staff PIN Modal */}
      {showPinModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-pin-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          onClick={() => setShowPinModal(false)}
        >
          <div
            className="w-full max-w-xs rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="staff-pin-title" className="text-lg font-bold text-slate-900 dark:text-white">
                Enter staff PIN
              </h2>
              <button
                type="button"
                aria-label="Close PIN entry"
                onClick={() => setShowPinModal(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-3 py-2" aria-label="Entered PIN digits">
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`h-3.5 w-3.5 rounded-full border transition-colors ${
                    idx < pinInput.length
                      ? 'bg-amber-400 border-amber-500'
                      : 'bg-transparent border-slate-300 dark:border-slate-600'
                  }`}
                />
              ))}
            </div>

            {pinError && (
              <p className="text-center text-xs text-red-600 dark:text-red-400">{pinError}</p>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handlePinDigit(digit)}
                  className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 text-base font-semibold text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer tabular-nums"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={handlePinBackspace}
                className="min-h-[48px] rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handlePinDigit('0')}
                className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 text-base font-semibold text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer tabular-nums"
              >
                0
              </button>
              <button
                type="button"
                disabled={checkingPin}
                onClick={handlePinSubmit}
                className="min-h-[48px] rounded-xl bg-amber-400 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
              >
                Unlock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
