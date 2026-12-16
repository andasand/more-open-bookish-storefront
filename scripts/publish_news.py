"""Collect a small, linked daily newspaper. UTC editions are immutable."""
from __future__ import annotations
import datetime as dt
import email.utils
import html
import json
import re
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "static" / "news"
SOURCES = [
    ("UN News", "https://news.un.org/feed/subscribe/en/news/all/rss.xml", "news.un.org"),
    ("NASA", "https://www.nasa.gov/feed/", "nasa.gov"),
    ("Wikimedia Diff", "https://diff.wikimedia.org/feed/", "diff.wikimedia.org"),
]

def published(value):
    if not value:
        return None
    try:
        stamp = email.utils.parsedate_to_datetime(value)
    except (ValueError, TypeError):
        try:
            stamp = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    if stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=dt.timezone.utc)
    return stamp.astimezone(dt.timezone.utc)

def parse_feed(data, source, domain, now):
    root = ET.fromstring(data)
    result = []
    for item in root.iter():
        if item.tag.rsplit("}", 1)[-1] not in ("item", "entry"):
            continue
        fields = {}
        for child in item:
            key = child.tag.rsplit("}", 1)[-1]
            fields[key] = child.text or child.attrib.get("href", "")
        url = fields.get("link", "").strip()
        parsed = urllib.parse.urlparse(url)
        host = (parsed.hostname or "").lower()
        if parsed.scheme != "https" or not (host == domain or host.endswith("." + domain)):
            continue
        stamp = published(fields.get("pubDate") or fields.get("published") or fields.get("updated"))
        if not stamp or now - stamp > dt.timedelta(days=14) or stamp > now + dt.timedelta(minutes=5):
            continue
        title = html.unescape(re.sub("<[^>]*>", "", fields.get("title", ""))).strip()
        if not title:
            continue
        # Two short linked headlines per source; do not reproduce article bodies.
        words = title.split()
        title = " ".join(words[:11]) + ("…" if len(words) > 11 else "")
        if any(entry["url"] == url for entry in result):
            continue
        result.append({"source": source, "title": title, "url": url, "published_at": stamp.isoformat()})
        if len(result) == 2:
            break
    return result

def write_index():
    editions = sorted(p.stem for p in (ROOT / "editions").glob("*.json")
                      if re.fullmatch(r"\d{4}-\d{2}-\d{2}", p.stem))
    (ROOT / "index.json").write_text(json.dumps({"editions": editions}, indent=2) + "\n", encoding="utf-8")

def main():
    now = dt.datetime.now(dt.timezone.utc)
    date = now.date().isoformat()
    (ROOT / "editions").mkdir(parents=True, exist_ok=True)
    target = ROOT / "editions" / (date + ".json")
    if target.exists():
        print("Edition already preserved:", date)
        write_index()
        return
    items, unavailable = [], []
    for source, url, domain in SOURCES:
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "MoreOpenBookishTimes/1.0 (linked RSS headlines)"})
            with urllib.request.urlopen(request, timeout=30) as response:
                data = response.read(600_001)
                if len(data) > 600_000:
                    raise ValueError("Feed exceeds size limit")
            stories = parse_feed(data, source, domain, now)
            if not stories:
                raise ValueError("No recent dated entries")
            items.extend(stories)
        except Exception as error:
            unavailable.append(source)
            print(source + " unavailable: " + type(error).__name__)
    if not items:
        raise SystemExit("No sources retrieved; previous edition remains available.")
    edition = {"date": date, "generated_at": now.isoformat(), "items": items,
               "unavailable_sources": unavailable, "corrections": []}
    with target.open("x", encoding="utf-8") as output:
        json.dump(edition, output, ensure_ascii=False, indent=2)
        output.write("\n")
    write_index()
    print("Published", date, "with", len(items), "linked headlines.")

if __name__ == "__main__":
    main()
