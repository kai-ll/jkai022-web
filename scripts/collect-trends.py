"""Collect only public Google Trends Trending Now RSS; no account data."""
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

REGIONS = ("US", "KR", "JP", "GB", "IN", "BR")
NS = "{https://trends.google.com/trending/rss}"
MAX_BYTES = 2_000_000

def utcnow():
    return datetime.now(timezone.utc).isoformat()

def source(region):
    if region not in REGIONS:
        raise ValueError("Invalid region")
    return "https://trends.google.com/trending/rss?geo=" + region

def parse_feed(data):
    if len(data) > MAX_BYTES or re.search(br"<!\s*(?:DOCTYPE|ENTITY)\b", data, re.I):
        raise ValueError("Unsafe or oversized RSS")
    root = ET.fromstring(data)
    if root.tag != "rss" or root.find("channel") is None:
        raise ValueError("Unexpected RSS format")
    items = []
    for item in root.findall("./channel/item")[:100]:
        term = (item.findtext("title") or "").strip()
        if not term or len(term) > 300:
            continue
        traffic = None
        for child in item:
            if child.tag.split("}")[-1] == "approx_traffic":
                value = (child.text or "").strip()
                traffic = value if value and len(value) <= 80 else None
                break
        published = None
        try:
            dt = parsedate_to_datetime(item.findtext("pubDate") or "")
            if dt.tzinfo:
                published = dt.astimezone(timezone.utc).isoformat()
        except (TypeError, ValueError, OverflowError):
            pass
        items.append({"term": term, "traffic": traffic, "publishedAt": published})
    if not items:
        raise ValueError("RSS feed contains no valid items")
    return items

def collect(region):
    url = source(region)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "JKAI022/0.4 (public Google Trends RSS reader)", "Accept": "application/rss+xml, application/xml, text/xml"})
        with urllib.request.urlopen(req, timeout=20) as res:
            from urllib.parse import urlsplit
            final = urlsplit(res.geturl())
            if final.scheme != "https" or final.hostname != "trends.google.com":
                raise ValueError("Unexpected source")
            items = parse_feed(res.read(MAX_BYTES + 1))
        print(region + ": " + str(len(items)) + " RSS items", flush=True)
        return {"source": url, "fetchedAt": utcnow(), "status": "ok", "items": items}
    except Exception as e:
        print(region + ": RSS unavailable (" + type(e).__name__ + ")", flush=True)
        return {"source": url, "fetchedAt": utcnow(), "status": "error", "items": []}

def main(output):
    with ThreadPoolExecutor(max_workers=3) as executor:
        regions = dict(zip(REGIONS, executor.map(collect, REGIONS)))
    payload = {"schema": "jkai022.google-trends-rss.v1", "generatedAt": utcnow(), "regions": regions}
    Path(output).write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    print("Successful regions: " + str(sum(v["status"] == "ok" for v in regions.values())) + "/" + str(len(REGIONS)), flush=True)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Expected output JSON path")
    main(sys.argv[1])
