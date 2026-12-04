"""Write the browser copy of the AI index, without Worker-only data.

``docs/index.json`` carries full-text chunks and quantised embeddings for the
Cloudflare Worker's retrieval. Browsers never read those fields, yet they made
up about 70% of what every article page downloaded. The skin loads
``docs/index.lite.json`` instead; the Worker keeps using the full index.
"""
import argparse
import json
from pathlib import Path

WORKER_ONLY_FIELDS = ("chunks", "embq")


def build_lite(index):
    """Return a copy of the index with Worker-only fields removed from each post."""
    lite = {key: value for key, value in index.items() if key != "posts"}
    lite["posts"] = [
        {key: value for key, value in post.items() if key not in WORKER_ONLY_FIELDS}
        for post in index.get("posts", [])
    ]
    return lite


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--src", default="docs/index.json")
    parser.add_argument("--out", default="docs/index.lite.json")
    args = parser.parse_args()

    source = Path(args.src)
    index = json.loads(source.read_text(encoding="utf-8"))
    text = json.dumps(build_lite(index), ensure_ascii=False, separators=(",", ":"))
    target = Path(args.out)
    if target.exists() and target.read_text(encoding="utf-8") == text:
        print(f"{target.name}: unchanged")
        return
    target.write_text(text, encoding="utf-8")
    print(f"{target.name}: {len(index.get('posts', []))} posts, "
          f"{len(text.encode('utf-8')) // 1024} KB (source {source.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
