import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('export_network', Path(__file__).parents[1] / 'scripts/export-network.py')
export = importlib.util.module_from_spec(spec)
spec.loader.exec_module(export)


class ExportTests(unittest.TestCase):
    def record(self):
        return dict(station='University', detector_id='test', country='USA', city='Atlanta',
                    running_status='Running', stability_status='Stable', data_availability='Available',
                    latest_observation='2026-12-03T01:00:00', first_observation=None,
                    observation_count=12, institution='University', latitude=33.75, longitude=-84.38,
                    private_path='/private', password='private')

    def test_public_allowlist_and_unknown_coordinates(self):
        row = self.record()
        row['latitude'] = None
        payload = export.build_payload([row], '2026-12-03T02:00:00Z')
        self.assertEqual(len(payload['rows'][0]), len(export.COLUMNS))
        self.assertIsNone(payload['rows'][0][11])
        self.assertNotIn('private', str(payload))
        self.assertEqual(payload['rows'][0][7], '2026-12-03 01:00:00')

    def test_invalid_export_preserves_previous_file(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'network.json'
            export.atomic_write(path, export.build_payload([self.record()]))
            previous = path.read_bytes()
            for rows in [[], [self.record(), self.record()], [dict(self.record(), longitude=999)]]:
                with self.assertRaises(ValueError):
                    export.atomic_write(path, export.build_payload(rows))
                self.assertEqual(path.read_bytes(), previous)


if __name__ == '__main__':
    unittest.main()
