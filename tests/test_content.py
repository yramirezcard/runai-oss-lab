"""Check the curriculum, local links, and image references."""
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ContentTests(unittest.TestCase):
    def test_curriculum_links_and_images_resolve(self):
        result = subprocess.run(
            [sys.executable, str(ROOT / 'scripts/check-content.py')],
            text=True,
            capture_output=True,
        )
        self.assertEqual(result.returncode, 0, result.stderr or result.stdout)
        self.assertIn('PASS:', result.stdout)


if __name__ == '__main__':
    unittest.main()
