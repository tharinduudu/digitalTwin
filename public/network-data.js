// Keep portal records separate: matching coordinates do not prove two IDs are one detector.
export const PORTAL_URL = 'https://cosmic.gsu.edu/~cosmic/dataportal/';
export const STATUS = {
  recent: { label: 'Recent data', color: '#347356' },
  review: { label: 'Check stability', color: '#98651e' },
  older: { label: 'Older data', color: '#79649b' },
  missing: { label: 'No ingested data', color: '#839297' },
};

// Classify only explicit institution names in the saved portal metadata.
export function institutionType(station) {
  const name = `${station.name || ''} ${station.institution || ''}`;
  if (/\b(school|high school|middle school)\b/i.test(name)) return 'school';
  if (/\b(university|universidad|Indian Institute of Technology)\b/i.test(name)) return 'university';
  return 'other';
}

export function statusKey(station) {
  if (station.running !== 'Running') return station.latest ? 'older' : 'missing';
  return station.stability === 'Check stability' ? 'review' : 'recent';
}

export function decodeSnapshot(snapshot) {
  if (snapshot.schemaVersion !== 1 || !Array.isArray(snapshot.rows) || !Array.isArray(snapshot.columns)) {
    throw new Error('Unsupported station snapshot');
  }
  const seen = new Set();
  return snapshot.rows.map(row => {
    if (row.length !== snapshot.columns.length) throw new Error('Incomplete station record');
    const station = Object.fromEntries(snapshot.columns.map((name, i) => [name, row[i]]));
    if (!station.id || seen.has(station.id)) throw new Error('Duplicate or missing detector ID');
    seen.add(station.id);
    if ((station.latitude !== null && (!Number.isFinite(station.latitude) || Math.abs(station.latitude) > 90)) ||
        (station.longitude !== null && (!Number.isFinite(station.longitude) || Math.abs(station.longitude) > 180)) ||
        !Number.isSafeInteger(station.observations) || station.observations < 0) {
      throw new Error(`Invalid location or count for ${station.id}`);
    }
    station.country = station.sourceCountry === 'USA' ? 'United States' : station.sourceCountry;
    station.displayName = station.name.startsWith('display name =') ? 'University of Ruhuna (data record)' : station.name;
    station.status = statusKey(station);
    station.institutionType = institutionType(station);
    const portal = new URL(PORTAL_URL);
    const query = snapshot.portalQueries?.[station.id];
    if (query) portal.search = new URLSearchParams(query).toString();
    station.portalUrl = portal.href;
    station.notes = [];
    if (station.id === 'Singapore_BrasBasah_1') {
      station.notes.push('The summary lists Santa Marta as the city. The portal map places this record in Bras Basah, Singapore.');
    }
    if (/Colombo|Ruhuna|FDHS|Atlanta_6/.test(station.id)) {
      station.notes.push('The portal contains other similarly named records. They remain separate until their identities are confirmed.');
    }
    if (station.id === 'Sri_Lanka_Colombo_Detector1_West' || station.id === 'University of Colombo Detector 2 East') {
      station.notes.push('The source data link uses an East/West label opposite to this summary name. The original link is preserved.');
    }
    if (station.id === 'usa_MountWilson_1') {
      station.notes.push('The portal lists Stable and 666,531 observations, but has no observation dates and says Awaiting ingestion.');
    }
    return station;
  });
}

export function networkTotals(stations) {
  return {
    records: stations.length,
    countries: new Set(stations.map(s => s.country)).size,
    recent: stations.filter(s => s.running === 'Running').length,
    available: stations.filter(s => s.availability === 'Available').length,
  };
}

export function filterStations(stations, { query = '', country = '', status = '' } = {}) {
  const term = query.trim().toLocaleLowerCase();
  return stations.filter(s => (!country || s.country === country) && (!status || s.status === status) &&
    `${s.name} ${s.id} ${s.city} ${s.country} ${s.institution}`.toLocaleLowerCase().includes(term));
}

// Nearby markers share a location pin; the panel still shows every source record.
export function groupLocations(stations) {
  const groups = new Map();
  for (const station of stations) {
    if (!Number.isFinite(station.latitude) || !Number.isFinite(station.longitude)) continue;
    const key = station.members ? station.id : `${station.latitude.toFixed(1)},${station.longitude.toFixed(1)}`;
    if (!groups.has(key)) groups.set(key, { key, latitude: station.latitude, longitude: station.longitude, stations: [] });
    groups.get(key).stations.push(station);
  }
  return [...groups.values()];
}

// Resolve host aliases explicitly; proximity alone never establishes a host.
const HOST_NAMES = {
  sri_lanka_Colombo_1: 'University of Colombo',
  sri_lanka_Colombo_2: 'University of Colombo',
  Sri_Lanka_Colombo_Detector1_West: 'University of Colombo',
  'University of Colombo Detector 2 East': 'University of Colombo',
  'display_name = "University of Ruhuna"': 'University of Ruhuna',
  sri_lanka_Ruhuna_1: 'University of Ruhuna',
  usa_Atlanta_FDHS: 'Frederick Douglass High School',
  usa_Atlanta_6: 'Frederick Douglass High School',
  Indore_India: 'Indian Institute of Technology Indore',
  Tripura_India: 'Tripura University',
  MSU_USA: 'Mississippi State University',
};

export function groupInstitutions(stations) {
  const groups = new Map();
  for (const station of stations) {
    const name = HOST_NAMES[station.id] || station.institution || station.displayName;
    const key = `${station.country}/${name.toLocaleLowerCase()}`;
    if (!groups.has(key)) groups.set(key, {
      ...station, id: `institution:${key}`, name, displayName: name,
      institution: name, institutionType: institutionType({ name }),
      city: station.id === 'Singapore_BrasBasah_1' ? 'Bras Basah' : station.city,
      members: [],
    });
    const group = groups.get(key);
    if (!Number.isFinite(group.latitude) && Number.isFinite(station.latitude) && Number.isFinite(station.longitude)) {
      group.latitude = station.latitude;
      group.longitude = station.longitude;
    }
    group.members.push(station);
  }
  return [...groups.values()].map(group => {
    const members = group.members;
    const recentCount = members.filter(s => s.running === 'Running').length;
    const availableCount = members.filter(s => s.availability === 'Available').length;
    const status = members.some(s => s.status === 'review') ? 'review' :
      members.some(s => s.status === 'recent') ? 'recent' :
      members.some(s => s.status === 'older') ? 'older' : 'missing';
    return { ...group, detectorCount: members.length, recentCount, availableCount, status,
      latest: members.map(s => s.latest).filter(Boolean).sort().at(-1) || null,
      // Institution links open the portal summary rather than a single detector.
      portalUrl: PORTAL_URL,
    };
  }).sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export function filterInstitutions(institutions, filters = {}) {
  return institutions.filter(institution => {
    const query = filters.query?.trim().toLocaleLowerCase() || '';
    const hostMatches = institution.displayName.toLocaleLowerCase().includes(query);
    return filterStations(institution.members, { ...filters, query: hostMatches ? '' : query }).length > 0;
  });
}
