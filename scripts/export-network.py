#!/usr/bin/env python3
"""Daily public export using the installed portal's read-only summary functions."""
import argparse
from datetime import datetime, timezone
import fcntl
import json
import math
import os
from pathlib import Path
import sys
import tempfile

COLUMNS = ['name', 'id', 'sourceCountry', 'city', 'running', 'stability',
           'availability', 'latest', 'first', 'observations', 'institution',
           'latitude', 'longitude']
SOURCE_KEYS = ['station', 'detector_id', 'country', 'city', 'running_status',
               'stability_status', 'data_availability', 'latest_observation',
               'first_observation', 'observation_count', 'institution',
               'latitude', 'longitude']


def build_payload(records, captured_at=None):
    rows = []
    seen = set()
    for record in records:
        row = [record.get(key) for key in SOURCE_KEYS]
        if not row[1] or row[1] in seen:
            raise ValueError('Missing or duplicate detector ID')
        seen.add(row[1])
        for i in [0, 2, 3, 4, 5, 6, 10]:
            row[i] = str(row[i] or '')
        for i in [7, 8]:
            row[i] = str(row[i]).replace('T', ' ') if row[i] else None
        count = row[9] if row[9] is not None else 0
        if isinstance(count, bool) or not math.isfinite(float(count)) or float(count) < 0 or int(count) != float(count):
            raise ValueError('Invalid observation count')
        row[9] = int(count)
        for i, limit in [(11, 90), (12, 180)]:
            value = row[i]
            if value is not None and (not math.isfinite(float(value)) or abs(float(value)) > limit):
                raise ValueError('Invalid coordinates')
            row[i] = float(value) if value is not None else None
        if not row[2]:
            raise ValueError('Missing country')
        rows.append(row)
    if not rows:
        raise ValueError('Empty summary; preserving last successful export')
    return {
        'schemaVersion': 1,
        'capturedAt': captured_at or datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
        'sourceUrl': 'https://cosmic.gsu.edu/~cosmic/dataportal/',
        'sourceView': 'Daily export from the portal Network summary',
        'columns': COLUMNS,
        'rows': rows,
    }


def atomic_write(path, payload):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + '\n'
    fd, name = tempfile.mkstemp(prefix='.network-', dir=path.parent)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as out:
            out.write(data)
            out.flush()
            os.fsync(out.fileno())
            os.fchmod(out.fileno(), 0o644)
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def portal_records(portal, data_root, database, metadata=None):
    # Import helpers only, never the Streamlit app (which would start its UI).
    sys.path.insert(0, str(Path(portal).resolve()))
    import pandas as pd
    from glowcost.detector_tree import discover_tree
    from glowcost.metadata import (load_detector_info_csv, tree_signature,
                                    add_local_data_status, local_rows_missing_from_metadata)
    from glowcost.network_summary import build_network_summary, build_network_stability
    from glowcost.sqlite_loader import (inspect_sqlite_database, load_network_summary_stats,
                                       load_network_health_aggregates)
    data_root = Path(data_root).resolve()
    status = inspect_sqlite_database(database)
    if not status['ready']:
        raise RuntimeError('Portal database is not ready; preserving previous export')
    tree = discover_tree(data_root)
    if not tree:
        raise RuntimeError('No configured detector folders; preserving previous export')
    metadata = Path(metadata) if metadata else Path(portal) / 'detector_info.csv'
    if not metadata.is_file():
        raise RuntimeError('Portal metadata file missing; preserving previous export')
    meta = load_detector_info_csv(str(metadata), tree_signature(tree))
    meta = add_local_data_status(meta, tree)
    missing = local_rows_missing_from_metadata(meta, tree)
    if not missing.empty:
        meta = pd.concat([meta, missing], ignore_index=True, sort=False)
    meta = add_local_data_status(meta, tree)
    stats = load_network_summary_stats(database)
    if stats.empty:
        raise RuntimeError('No summary statistics; preserving previous export')
    # Bounded precomputed hourly means, using the same 7-day window as the portal.
    stability = build_network_stability(load_network_health_aggregates(database, 7), recent_hours=48)
    stats = stats.merge(stability, on='detector_id', how='left')
    summary = build_network_summary(meta, stats, database_ready=True, recent_hours=48)
    # Only the explicit public allowlist is serialized; no paths, accounts or tokens.
    return json.loads(summary[SOURCE_KEYS].to_json(orient='records', date_format='iso', date_unit='s'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--portal', required=True)
    parser.add_argument('--data-root', required=True)
    parser.add_argument('--database', required=True)
    parser.add_argument('--metadata', help='Active detector_info.csv (defaults to the portal directory)')
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    # Avoid overlapping manual/cron runs; hold the lock through the atomic publish.
    with open(args.output + '.lock', 'a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        payload = build_payload(portal_records(args.portal, args.data_root, args.database, args.metadata))
        atomic_write(args.output, payload)
        print('{}: exported {} detector listings'.format(payload['capturedAt'], len(payload['rows'])))


if __name__ == '__main__':
    main()
