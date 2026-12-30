import { useMemo, useState } from 'react';
import { ChevronRight, Search, Ticket, X } from 'lucide-react';
import { filterStations, getStationByCode, type Station } from '../domain/stations';
import { calculateFareByStationCodes, formatSen } from '../domain/transitRules';

interface StationsViewProps {
  homeStationCode: string;
  onBuyFromStation: (originCode: string, destinationCode: string) => void;
  onSetHomeStation: (code: string) => void;
}

const STATION_BANNER_IMAGE = '/src/assets/images/mrt_station_interior_1798629396823.jpg';

export function StationsView({
  homeStationCode,
  onBuyFromStation,
  onSetHomeStation,
}: StationsViewProps) {
  const [query, setQuery] = useState('');
  const [selectedCode, setSelectedCode] = useState<string>(homeStationCode || 'PY21');
  const [bannerFailed, setBannerFailed] = useState(false);

  const filtered = useMemo(() => filterStations(query), [query]);
  const selected: Station | undefined = getStationByCode(selectedCode) ?? filtered[0];
  const homeStation = getStationByCode(homeStationCode);

  const fareFromHome = useMemo(() => {
    if (!selected || !homeStation || selected.code === homeStation.code) return null;
    return calculateFareByStationCodes(homeStation.code, selected.code, 'card');
  }, [selected, homeStation]);

  return (
    <div className="space-y-6 animate-surface-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Stations
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            MRT Putrajaya Line in route order · 36 stations from PY01 to PY41
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="station-search" className="sr-only">
            Search stations by name or code
          </label>
          <input
            id="station-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or code (e.g. PY21)"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-9 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear station search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Route-Order List */}
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <Search className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                No station found
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Try another station name or code such as PY01, KLCC, or Putrajaya.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-4 min-h-[42px] rounded-xl bg-slate-900 dark:bg-amber-400 px-4 text-sm font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-amber-300 transition-colors cursor-pointer"
              >
                Show all 36 stations
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[680px] overflow-y-auto">
              {filtered.map((station, i) => {
                const isSelected = selected?.code === station.code;
                const isHome = station.code === homeStationCode;
                return (
                  <button
                    key={station.code}
                    type="button"
                    onClick={() => setSelectedCode(station.code)}
                    className={`w-full text-left px-5 py-3.5 flex items-center gap-4 transition-colors cursor-pointer min-h-[60px] ${
                      isSelected
                        ? 'bg-amber-50 dark:bg-amber-500/12'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    {/* Minimal Transit Line Rail Indicator */}
                    <div className="flex flex-col items-center self-stretch justify-center w-6 shrink-0 relative">
                      {!query && i > 0 && (
                        <span className="w-0.5 flex-1 bg-amber-400/70 absolute -top-3.5 bottom-1/2" />
                      )}
                      <span
                        className={`relative z-10 rounded-full border-2 ${
                          isSelected
                            ? 'w-3.5 h-3.5 bg-amber-400 border-slate-900 dark:border-white'
                            : 'w-2.5 h-2.5 bg-white dark:bg-slate-900 border-amber-500'
                        }`}
                      />
                      {!query && i < filtered.length - 1 && (
                        <span className="w-0.5 flex-1 bg-amber-400/70 absolute top-1/2 -bottom-3.5" />
                      )}
                    </div>

                    <div className="w-14 shrink-0 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                      {station.code}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {station.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {station.zone}
                        {station.isUnderground ? ' · Underground' : ' · Elevated'}
                        {isHome ? ' · Home station' : ''}
                      </p>
                    </div>

                    <ChevronRight
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        isSelected ? 'text-amber-600 dark:text-amber-400 translate-x-0.5' : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Station Details Panel */}
        <aside className="lg:col-span-5 lg:sticky lg:top-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          {selected ? (
            <>
              <div className="relative h-44 bg-slate-900">
                {!bannerFailed ? (
                  <img
                    src={STATION_BANNER_IMAGE}
                    alt="Modern Putrajaya Line MRT station platform interior"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-slate-800 to-slate-950" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 text-white">
                  <p className="font-mono text-xs font-semibold text-amber-300">
                    {selected.code} · Stop {selected.index + 1} of 36
                  </p>
                  <h2 className="mt-0.5 text-xl font-bold tracking-tight">
                    {selected.name}
                  </h2>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Zone</p>
                    <p className="mt-0.5 font-medium text-slate-900 dark:text-white">{selected.zone}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Structure</p>
                    <p className="mt-0.5 font-medium text-slate-900 dark:text-white">
                      {selected.isUnderground ? 'Underground' : 'Elevated'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Park &amp; Ride</p>
                    <p className="mt-0.5 font-medium text-slate-900 dark:text-white">
                      {selected.hasParkAndRide ? 'Available' : 'Not available'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Step-free access</p>
                    <p className="mt-0.5 font-medium text-slate-900 dark:text-white">Lifts &amp; escalators</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Area</p>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{selected.areaHint}</p>
                </div>

                {fareFromHome && homeStation && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Fare from home station ({homeStation.code} {homeStation.name}) · {fareFromHome.stops} {fareFromHome.stops === 1 ? 'stop' : 'stops'}
                    </p>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Card</p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatSen(fareFromHome.cardFareSen)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Cash</p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatSen(fareFromHome.cashFareSen)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Concession</p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatSen(fareFromHome.concessionFareSen)}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-2 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const origin = homeStationCode === selected.code
                        ? selected.code === 'PY01'
                          ? 'PY21'
                          : 'PY01'
                        : homeStationCode;
                      onBuyFromStation(origin, selected.code);
                    }}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer"
                  >
                    <Ticket className="w-4 h-4" />
                    Buy ticket to {selected.code}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetHomeStation(selected.code)}
                    disabled={selected.code === homeStationCode}
                    className="w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {selected.code === homeStationCode
                      ? 'Current home station'
                      : 'Set as home station'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a station from the list to view details and fares.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
