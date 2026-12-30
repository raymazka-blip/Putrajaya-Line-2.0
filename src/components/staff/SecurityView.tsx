import { useState } from 'react';
import { Ban, CheckCircle2, CloudUpload, ShieldCheck, ShieldAlert } from 'lucide-react';
import { verifyGateRecordHmac } from '../../data/crypto';
import { formatSen } from '../../domain/transitRules';
import type { GateRecord, TransitCard } from '../../domain/types';

interface SecurityViewProps {
  gateRecords: GateRecord[];
  cards: TransitCard[];
  blockedCardUids: string[];
  onSyncNow: () => void;
  onToggleBlockCard: (cardUid: string, blocked: boolean) => void;
}

export function SecurityView({
  gateRecords,
  cards,
  blockedCardUids,
  onSyncNow,
  onToggleBlockCard,
}: SecurityViewProps) {
  const [hmacStatuses, setHmacStatuses] = useState<Record<string, boolean>>({});
  const [verifying, setVerifying] = useState(false);
  const [newBlockUid, setNewBlockUid] = useState('');

  const unsyncedCount = gateRecords.filter((r) => !r.synced).length;
  const blockedSet = new Set(blockedCardUids);

  const handleVerifyAll = async () => {
    setVerifying(true);
    try {
      const next: Record<string, boolean> = {};
      for (const rec of gateRecords) {
        next[rec.uuid] = await verifyGateRecordHmac(rec);
      }
      setHmacStatuses(next);
    } finally {
      setVerifying(false);
    }
  };

  const handleManualBlock = () => {
    const clean = newBlockUid.trim().toUpperCase();
    if (!clean) return;
    onToggleBlockCard(clean, true);
    setNewBlockUid('');
  };

  const verifiedValues = Object.values(hmacStatuses);
  const invalidCount = verifiedValues.filter((v) => !v).length;

  return (
    <div className="space-y-6 animate-surface-enter">
      {/* Sync Queue & Integrity Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Sync queue status
              </p>
              <h3 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {unsyncedCount === 0 ? 'All synced' : `${unsyncedCount} queued`}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Records are stored locally with UUID deduplication before syncing.
              </p>
            </div>
            <CloudUpload className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <button
            type="button"
            disabled={unsyncedCount === 0}
            onClick={onSyncNow}
            className="min-h-[42px] self-start rounded-xl bg-amber-400 px-4 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {unsyncedCount === 0 ? 'Queue empty' : `Sync ${unsyncedCount} pending`}
          </button>
        </div>

        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Record integrity (HMAC-SHA256)
              </p>
              <h3 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {verifiedValues.length === 0
                  ? `${gateRecords.length} signed`
                  : invalidCount === 0
                  ? 'All valid'
                  : `${invalidCount} altered`}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Every gate decision is protected with a persistent signing key.
              </p>
            </div>
            {invalidCount === 0 ? (
              <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0" />
            )}
          </div>
          <button
            type="button"
            disabled={verifying || gateRecords.length === 0}
            onClick={handleVerifyAll}
            className="min-h-[42px] self-start rounded-xl bg-slate-900 dark:bg-slate-800 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {verifying ? 'Verifying...' : 'Verify audit log'}
          </button>
        </div>
      </div>

      {/* Blocked Cards Management */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Blocked cards list
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enforced at both online and offline gates.
            </p>
          </div>
          <div className="flex gap-2">
            <label htmlFor="block-uid-input" className="sr-only">
              Card UID to block
            </label>
            <input
              id="block-uid-input"
              type="text"
              value={newBlockUid}
              onChange={(e) => setNewBlockUid(e.target.value.toUpperCase())}
              placeholder="Card UID"
              className="w-36 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 font-mono text-xs text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleManualBlock}
              className="min-h-[40px] rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
            >
              Block UID
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {cards.map((card) => {
            const blocked = blockedSet.has(card.uid) || card.isBlocked;
            return (
              <div key={card.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {card.label}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {card.uid}
                    <span className="mx-1.5 font-sans" aria-hidden="true">·</span>
                    <span className="font-sans tabular-nums">{formatSen(card.balanceSen)}</span>
                    <span className="mx-1.5 font-sans" aria-hidden="true">·</span>
                    <span className={blocked ? 'text-red-600 dark:text-red-400 font-sans font-medium' : 'text-emerald-700 dark:text-emerald-400 font-sans'}>
                      {blocked ? 'Blocked' : 'Active'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleBlockCard(card.uid, !blocked)}
                  className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    blocked
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100'
                      : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 hover:bg-red-100'
                  }`}
                >
                  {blocked ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                  {blocked ? 'Unblock' : 'Block'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Audit Log */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Gate audit log
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {gateRecords.length} {gateRecords.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        {gateRecords.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No gate events recorded yet. Process a tap in Gate mode to populate the audit log.
          </p>
        ) : (
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Time</th>
                  <th className="py-2.5 pr-4 font-medium">Gate</th>
                  <th className="py-2.5 pr-4 font-medium">Outcome</th>
                  <th className="py-2.5 pr-4 font-medium">Reason</th>
                  <th className="py-2.5 pr-4 font-medium">Sync</th>
                  <th className="py-2.5 font-medium text-right">Integrity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {gateRecords.map((rec) => {
                  const verified = hmacStatuses[rec.uuid];
                  return (
                    <tr key={rec.uuid} className="text-slate-700 dark:text-slate-300">
                      <td className="py-3 pr-4 font-mono tabular-nums whitespace-nowrap">
                        {new Date(rec.createdAtMs).toLocaleTimeString('en-MY', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-3 pr-4 font-mono whitespace-nowrap">
                        {rec.stationCode} · {rec.direction}
                      </td>
                      <td
                        className={`py-3 pr-4 font-semibold uppercase whitespace-nowrap ${
                          rec.outcome === 'open'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {rec.outcome}
                      </td>
                      <td className="py-3 pr-4 max-w-xs truncate">{rec.reason}</td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {rec.synced ? 'Synced' : 'Queued'}
                      </td>
                      <td className="py-3 text-right font-mono whitespace-nowrap">
                        {verified === undefined ? (
                          <span className="text-slate-400">{rec.hmacHex.slice(0, 8)}…</span>
                        ) : verified ? (
                          <span className="text-emerald-700 dark:text-emerald-400">Valid</span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400">Altered</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
