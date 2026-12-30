export interface Station {
  code: string;
  name: string;
  index: number;
  zone: string;
  areaHint: string;
  hasParkAndRide: boolean;
  isUnderground: boolean;
}

/**
 * Exact 36 MRT Putrajaya Line stations in operational list order.
 * Gaps in station codes (PY02, PY25, PY26, PY30, PY35) are intentional.
 * No interchanges are invented.
 */
export const PUTRAJAYA_STATIONS: readonly Station[] = [
  { code: 'PY01', name: 'Kwasa Damansara', index: 0, zone: 'North', areaHint: 'Terminal depot & park-and-ride', hasParkAndRide: true, isUnderground: false },
  { code: 'PY03', name: 'Kampung Selamat', index: 1, zone: 'North', areaHint: 'Sungai Buloh North', hasParkAndRide: false, isUnderground: false },
  { code: 'PY04', name: 'Sungai Buloh', index: 2, zone: 'North', areaHint: 'Jalan Kuala Selangor corridor', hasParkAndRide: true, isUnderground: false },
  { code: 'PY05', name: 'Damansara Damai', index: 3, zone: 'North', areaHint: 'Damansara Damai residential hub', hasParkAndRide: false, isUnderground: false },
  { code: 'PY06', name: 'Sri Damansara Barat', index: 4, zone: 'North', areaHint: 'Bandar Sri Damansara West', hasParkAndRide: true, isUnderground: false },
  { code: 'PY07', name: 'Sri Damansara Sentral', index: 5, zone: 'North', areaHint: 'Persiaran Perdana', hasParkAndRide: true, isUnderground: false },
  { code: 'PY08', name: 'Sri Damansara Timur', index: 6, zone: 'North', areaHint: 'Jalan Lingkaran Tengah 2', hasParkAndRide: false, isUnderground: false },
  { code: 'PY09', name: 'Metro Prima', index: 7, zone: 'Kepong', areaHint: 'Kepong commercial centre', hasParkAndRide: false, isUnderground: false },
  { code: 'PY10', name: 'Kepong Baru', index: 8, zone: 'Kepong', areaHint: 'Kepong Baru town centre', hasParkAndRide: false, isUnderground: false },
  { code: 'PY11', name: 'Jinjang', index: 9, zone: 'Kepong', areaHint: 'Jalan Kepong', hasParkAndRide: true, isUnderground: false },
  { code: 'PY12', name: 'Sri Delima', index: 10, zone: 'Kepong', areaHint: 'Jalan Kuching frontage', hasParkAndRide: false, isUnderground: false },
  { code: 'PY13', name: 'Kampung Batu', index: 11, zone: 'Sentul', areaHint: 'Jalan Ipoh North', hasParkAndRide: false, isUnderground: false },
  { code: 'PY14', name: 'Kentonmen', index: 12, zone: 'Sentul', areaHint: 'Jalan Ipoh corridor', hasParkAndRide: false, isUnderground: false },
  { code: 'PY15', name: 'Jalan Ipoh', index: 13, zone: 'Sentul', areaHint: 'Batu & Jalan Ipoh', hasParkAndRide: false, isUnderground: true },
  { code: 'PY16', name: 'Sentul Barat', index: 14, zone: 'Sentul', areaHint: 'Sentul West district', hasParkAndRide: false, isUnderground: true },
  { code: 'PY17', name: 'Titiwangsa', index: 15, zone: 'City Centre', areaHint: 'Titiwangsa civic hub', hasParkAndRide: false, isUnderground: true },
  { code: 'PY18', name: 'Hospital Kuala Lumpur', index: 16, zone: 'City Centre', areaHint: 'Medical campus access', hasParkAndRide: false, isUnderground: true },
  { code: 'PY19', name: 'Raja Uda', index: 17, zone: 'City Centre', areaHint: 'Kampung Baru North', hasParkAndRide: false, isUnderground: true },
  { code: 'PY20', name: 'Ampang Park', index: 18, zone: 'City Centre', areaHint: 'Jalan Ampang business strip', hasParkAndRide: false, isUnderground: true },
  { code: 'PY21', name: 'Persiaran KLCC', index: 19, zone: 'City Centre', areaHint: 'KLCC East precinct', hasParkAndRide: false, isUnderground: true },
  { code: 'PY22', name: 'Conlay', index: 20, zone: 'City Centre', areaHint: 'Jalan Conlay arts district', hasParkAndRide: false, isUnderground: true },
  { code: 'PY23', name: 'Tun Razak Exchange', index: 21, zone: 'City Centre', areaHint: 'Financial district', hasParkAndRide: false, isUnderground: true },
  { code: 'PY24', name: 'Chan Sow Lin', index: 22, zone: 'City Centre', areaHint: 'South city corridor', hasParkAndRide: false, isUnderground: true },
  { code: 'PY27', name: 'Kuchai', index: 23, zone: 'South KL', areaHint: 'Kuchai Lama commercial zone', hasParkAndRide: true, isUnderground: false },
  { code: 'PY28', name: 'Taman Naga Emas', index: 24, zone: 'South KL', areaHint: 'Salak South Garden', hasParkAndRide: true, isUnderground: false },
  { code: 'PY29', name: 'Sungai Besi', index: 25, zone: 'South KL', areaHint: 'Sungai Besi town', hasParkAndRide: true, isUnderground: false },
  { code: 'PY31', name: 'Serdang Raya Utara', index: 26, zone: 'Serdang', areaHint: 'Serdang Raya North', hasParkAndRide: true, isUnderground: false },
  { code: 'PY32', name: 'Serdang Raya Selatan', index: 27, zone: 'Serdang', areaHint: 'Serdang Raya South', hasParkAndRide: false, isUnderground: false },
  { code: 'PY33', name: 'Serdang Jaya', index: 28, zone: 'Serdang', areaHint: 'Seri Kembangan', hasParkAndRide: false, isUnderground: false },
  { code: 'PY34', name: 'UPM', index: 29, zone: 'Serdang', areaHint: 'University campus access', hasParkAndRide: true, isUnderground: false },
  { code: 'PY36', name: 'Taman Equine', index: 30, zone: 'Serdang', areaHint: 'Equine Park commercial area', hasParkAndRide: true, isUnderground: false },
  { code: 'PY37', name: 'Putra Permai', index: 31, zone: 'Serdang', areaHint: 'Putra Permai neighbourhood', hasParkAndRide: false, isUnderground: false },
  { code: 'PY38', name: '16 Sierra', index: 32, zone: 'Cyberjaya', areaHint: '16 Sierra residential precinct', hasParkAndRide: false, isUnderground: false },
  { code: 'PY39', name: 'Cyberjaya Utara', index: 33, zone: 'Cyberjaya', areaHint: 'Cyberjaya North tech park', hasParkAndRide: true, isUnderground: false },
  { code: 'PY40', name: 'Cyberjaya City Centre', index: 34, zone: 'Cyberjaya', areaHint: 'Cyberjaya civic core', hasParkAndRide: false, isUnderground: false },
  { code: 'PY41', name: 'Putrajaya Sentral', index: 35, zone: 'Putrajaya', areaHint: 'Southern terminal station', hasParkAndRide: true, isUnderground: false },
];

export function getStationByCode(code: string): Station | undefined {
  return PUTRAJAYA_STATIONS.find((s) => s.code === code);
}

export function getStationIndex(code: string): number {
  const station = getStationByCode(code);
  return station ? station.index : -1;
}

export function filterStations(query: string): Station[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [...PUTRAJAYA_STATIONS];
  return PUTRAJAYA_STATIONS.filter(
    (station) =>
      station.name.toLowerCase().includes(trimmed) ||
      station.code.toLowerCase().includes(trimmed)
  );
}
