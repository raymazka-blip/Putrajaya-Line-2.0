import { PUTRAJAYA_STATIONS } from '../domain/stations';
import type { OperationsSampleRecord } from '../domain/types';

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

const FAULT_REASONS = [
  'Reader antenna retry at peak hour',
  'Blocked card presentation declined',
  'Expired QR ticket rejected',
  'Double entry attempt prevented',
  'Insufficient exit balance hold',
  'Optical scanner lens cleaning alert',
];

/**
 * Generates deterministic 7-day sample operations data across all 36 Putrajaya Line stations.
 * Kept strictly separate from real passenger transactions.
 */
export function buildWeeklySampleOperations(referenceNowMs = Date.now()): OperationsSampleRecord[] {
  const records: OperationsSampleRecord[] = [];
  const rand = seededRandom(20260411);

  for (let dayOffset = 6; dayOffset >= 0; dayOffset -= 1) {
    const d = new Date(referenceNowMs - dayOffset * 86_400_000);
    const dateKey = formatDateKey(d);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const dayFactor = isWeekend ? 0.72 : 1.0 + (6 - dayOffset) * 0.03;

    for (const station of PUTRAJAYA_STATIONS) {
      // Higher commuter density through City Centre, TRX, KLCC, Putrajaya Sentral, Sungai Buloh
      const isMajor =
        station.zone === 'City Centre' ||
        station.code === 'PY01' ||
        station.code === 'PY04' ||
        station.code === 'PY29' ||
        station.code === 'PY34' ||
        station.code === 'PY41';

      const baseVolume = isMajor ? 420 : 165;
      const entries = Math.round((baseVolume + rand() * (isMajor ? 260 : 120)) * dayFactor);
      const exits = Math.max(0, entries + Math.round((rand() - 0.5) * 40));
      const avgFareSen = isMajor ? 285 : 235;
      const revenueSen = Math.round(((entries + exits) / 2) * avgFareSen);

      const faultRoll = rand();
      const faults = faultRoll > 0.88 ? 2 : faultRoll > 0.65 ? 1 : 0;
      const faultDetails: string[] = [];
      for (let f = 0; f < faults; f += 1) {
        const reason = FAULT_REASONS[Math.floor(rand() * FAULT_REASONS.length)];
        faultDetails.push(`${reason} (${station.code})`);
      }

      records.push({
        id: `sample_${dateKey}_${station.code}`,
        dateKey,
        stationCode: station.code,
        entries,
        exits,
        revenueSen,
        faults,
        faultDetails,
      });
    }
  }

  return records;
}
