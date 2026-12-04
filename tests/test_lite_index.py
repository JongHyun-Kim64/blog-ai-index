import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build_lite_index import WORKER_ONLY_FIELDS, build_lite

# Fields the skin reads from each post (see skin/ai-features.js).
CLIENT_FIELDS = {"id", "url", "title", "summary", "keywords", "excerpt", "related"}


class LiteIndexTests(unittest.TestCase):
    def test_worker_only_fields_are_removed_and_the_rest_is_kept(self):
        index = {"blog": "b", "generated": "g", "mode": "Gemini", "count": 1, "posts": [{
            "id": 1, "url": "u", "title": "t", "summary": "s", "keywords": ["k"], "excerpt": "e",
            "related": [2], "tags": ["x"], "category": "c", "date": "2026-01-01",
            "chunks": [{"heading": "h", "text": "long body"}], "embq": "AAAA"}]}
        lite = build_lite(index)
        self.assertEqual({k: v for k, v in lite.items() if k != "posts"},
                         {"blog": "b", "generated": "g", "mode": "Gemini", "count": 1})
        post = lite["posts"][0]
        for field in WORKER_ONLY_FIELDS:
            self.assertNotIn(field, post)
        self.assertTrue(CLIENT_FIELDS <= set(post))
        self.assertEqual(post["tags"], ["x"])
        # The source index must stay intact for the Worker.
        self.assertIn("chunks", index["posts"][0])

    def test_published_lite_index_matches_the_full_index(self):
        full_path, lite_path = ROOT / "docs" / "index.json", ROOT / "docs" / "index.lite.json"
        if not lite_path.exists():
            self.skipTest("index.lite.json has not been generated yet")
        full = json.loads(full_path.read_text(encoding="utf-8"))
        lite = json.loads(lite_path.read_text(encoding="utf-8"))
        self.assertEqual(lite, build_lite(full))
        self.assertLess(lite_path.stat().st_size, full_path.stat().st_size // 2)


if __name__ == "__main__":
    unittest.main()
