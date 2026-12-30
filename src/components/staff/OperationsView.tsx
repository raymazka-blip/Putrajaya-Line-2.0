import { useMemo, useState } from 'react';
import { PUTRAJAYA_STATIONS, getStationByCode } from '../../domain/stations';
import { formatSen } from '../../domain/transitRules';
import type { GateRecord, OperationsSampleRecord } from '../../domain/types';

interface OperationsViewProps {
  sampleOperations: OperationsSampleRecord[];
  liveGateRecords: GateRecord[];
}

type DataScope = 'sample' | 'live';

export function OperationsView({ sampleOperations, liveGateRecords }: OperationsViewProps) {
  const [scope, setScope] = useState<DataScope>('sample');
  const [stationFilter, setStationFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('ALL');

  const dateOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of sampleOperations) set.add(r.dateKey);
    return Array.from(set).sort();
  }, [sampleOperations]);

  const filteredSample = useMemo(() => {
    return sampleOperations.filter((r) => {
      if (stationFilter !== 'ALL' && r.stationCode !== stationFilter) return false;
      if (dateFilter !== 'ALL' && r.dateKey !== dateFilter) return false;
      return true;
    });
  }, [sampleOperations, stationFilter, dateFilter]);

  const filteredLive = useMemo(() => {
    return liveGateRecords.filter((r) => {
      if (stationFilter !== 'ALL' && r.stationCode !== stationFilter) return false;
      if (dateFilter !== 'ALL') {
        const key = new Date(r.createdAtMs).toISOString().slice(0, 10);
        if (key !== dateFilter) return false;
      }
      return true;
    });
  }, [liveGateRecords, stationFilter, dateFilter]);

  const summary = useMemo(() => {
    if (scope === 'sample') {
      let entries = 0;
      let exits = 0;
      let revenueSen = 0;
      let faults = 0;
      for (const r of filteredSample) {
        entries += r.entries;
        exits += r.exits;
        revenueSen += r.revenueSen;
        faults += r.faults;
      }
      return { entries, exits, revenueSen, faults };
    }

    let entries = 0;
    let exits = 0;
    let revenueSen = 0;
    let faults = 0;
    for (const g of filteredLive) {
      if (g.outcome === 'open' && g.direction === 'entry') entries += 1;
      if (g.outcome === 'open' && g.direction === 'exit') exits += 1;
      if (g.outcome === 'open') revenueSen += g.fareSen;
      if (g.outcome === 'closed') faults += 1;
    }
    return { entries, exits, revenueSen, faults };
  }, [scope, filteredSample, filteredLive]);

  const stationBars = useMemo(() => {
    const map = new Map<string, { code: string; entries: number; exits: number; revenueSen: number; faults: number }>();
    if (scope === 'sample') {
      for (const r of filteredSample) {
        const cur = map.get(r.stationCode) ?? { code: r.stationCode, entries: 0, exits: 0, revenueSen: 0, faults: 0 };
        cur.entries += r.entries;
        cur.exits += r.exits;
        cur.revenueSen += r.revenueSen;
        cur.faults += r.faults;
        map.set(r.stationCode, cur);
      }
    } else {
      for (const g of filteredLive) {
        const cur = map.get(g.stationCode) ?? { code: g.stationCode, entries: 0, exits: 0, revenueSen: 0, faults: 0 };
        if (g.outcome === 'open' && g.direction === 'entry') cur.entries += 1;
        if (g.outcome === 'open' && g.direction === 'exit') cur.exits += 1;
        if (g.outcome === 'open') cur.revenueSen += g.fareSen;
        if (g.outcome === 'closed') cur.faults += 1;
        map.set(g.stationCode, cur);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.entries + b.exits - (a.entries + a.exits))
      .slice(0, 10);
  }, [scope, filteredSample, filteredLive]);

  const trendPoints = useMemo(() => {
    const map = new Map<string, { dateKey: string; total: number; revenueSen: number }>();
    if (scope === 'sample') {
      for (const r of filteredSample) {
        const cur = map.get(r.dateKey) ?? { dateKey: r.dateKey, total: 0, revenueSen: 0 };
        cur.total += r.entries + r.exits;
        cur.revenueSen += r.revenueSen;
        map.set(r.dateKey, cur);
      }
    } else {
      for (const g of filteredLive) {
        const dateKey = new Date(g.createdAtMs).toISOString().slice(0, 10);
        const cur = map.get(dateKey) ?? { dateKey, total: 0, revenueSen: 0 };
        if (g.outcome === 'open') {
          cur.total += 1;
          cur.revenueSen += g.fareSen;
        }
        map.set(dateKey, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }, [scope, filteredSample, filteredLive]);

  const faultList = useMemo(() => {
    if (scope === 'sample') {
      return filteredSample
        .flatMap((r) =>
          r.faultDetails.map((detail, idx) => ({
            id: `${r.id}-${idx}`,
            when: r.dateKey,
            stationCode: r.stationCode,
            detail,
          }))
        )
        .slice(0, 12);
    }
    return filteredLive
      .filter((g) => g.outcome === 'closed')
      .map((g) => ({
        id: g.uuid,
        when: new Date(g.createdAtMs).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' }),
        stationCode: g.stationCode,
        detail: g.reason,
      }));
  }, [scope, filteredSample, filteredLive]);

  const maxBar = Math.max(1, ...stationBars.map((b) => Math.max(b.entries, b.exits)));
  const maxTrend = Math.max(1, ...trendPoints.map((p) => p.revenueSen));

  return (
    <div className="space-y-6 animate-surface-enter">
      {/* Filters & Data Scope (strictly separated) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Operations overview
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {scope === 'sample'
              ? 'Viewing seeded 7-day sample records (kept separate from live transactions).'
              : 'Viewing live gate transactions recorded in this session.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setScope('sample')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                scope === 'sample'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              7-day sample
            </button>
            <button
              type="button"
              onClick={() => setScope('live')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                scope === 'live'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Live records ({liveGateRecords.length})
            </button>
          </div>

          <label htmlFor="ops-date-filter" className="sr-only">
            Filter by date
          </label>
          <select
            id="ops-date-filter"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white"
          >
            <option value="ALL">All dates</option>
            {dateOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <label htmlFor="ops-station-filter" className="sr-only">
            Filter by station
          </label>
          <select
            id="ops-station-filter"
            value={stationFilter}
            onChange={(e) => setStationFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white"
          >
            <option value="ALL">All 36 stations</option>
            {PUTRAJAYA_STATIONS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Entries</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {summary.entries.toLocaleString('en-MY')}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Exits</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {summary.exits.toLocaleString('en-MY')}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Revenue</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-amber-300 tabular-nums">
            {formatSen(summary.revenueSen)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Faults / Declines</p>
          <p className="mt-2 text-3xl font-bold text-red-600 dark:text-red-400 tabular-nums">
            {summary.faults.toLocaleString('en-MY')}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Bar Chart: Entries & Exits per Station */}
        <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Entries &amp; exits by station
            </h3>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" /> Entries
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-700 dark:bg-slate-400 inline-block" /> Exits
              </span>
            </div>
          </div>

          {stationBars.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No gate activity matches this filter yet.
            </p>
          ) : (
            <div className="space-y-3">
              {stationBars.map((bar) => (
                <div key={bar.code} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-3 sm:col-span-2 font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {bar.code}
                  </div>
                  <div className="col-span-6 sm:col-span-7 space-y-1">
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${Math.max(4, Math.round((bar.entries / maxBar) * 100))}%` }}
                      />
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-slate-700 dark:bg-slate-400"
                        style={{ width: `${Math.max(4, Math.round((bar.exits / maxBar) * 100))}%` }}
                      />
                    </div>
                  </div>
                  <div className="col-span-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {bar.entries} / {bar.exits}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Trend Chart */}
        <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 flex flex-col">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-5">
            Daily revenue trend
          </h3>
          {trendPoints.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 my-auto">
              No daily revenue recorded yet.
            </p>
          ) : (
            <div className="flex-1 flex flex-col justify-end">
              <div className="h-44 flex items-end gap-2.5 pt-4 border-b border-slate-200 dark:border-slate-800 pb-2">
                {trendPoints.map((pt) => {
                  const pct = Math.max(8, Math.round((pt.revenueSen / maxTrend) * 100));
                  return (
                    <div key={pt.dateKey} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {pt.revenueSen >= 100_000
                          ? `${(pt.revenueSen / 100_000).toFixed(1)}k`
                          : formatSen(pt.revenueSen).replace('RM ', '')}
                      </span>
                      <div
                        className="w-full max-w-[36px] rounded-t-lg bg-amber-400 transition-all"
                        style={{ height: `${pct}%` }}
                        title={`${pt.dateKey}: ${formatSen(pt.revenueSen)}`}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2.5 pt-2">
                {trendPoints.map((pt) => (
                  <div
                    key={pt.dateKey}
                    className="flex-1 text-center font-mono text-[10px] text-slate-500 dark:text-slate-400"
                  >
                    {pt.dateKey.slice(5)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Fault List */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Recent faults &amp; declined taps
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {faultList.length} shown
          </span>
        </div>

        {faultList.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No faults recorded for the selected filters.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {faultList.map((f) => (
              <div key={f.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white">{f.detail}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono">{f.stationCode}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{getStationByCode(f.stationCode)?.name ?? f.stationCode}</span>
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                  {f.when}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
