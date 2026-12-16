#!/usr/bin/env python3
"""Refresh data/catches.json (Great Catches gallery) from Cloudinary.

Runs in the same GitHub Action as scripts/build_fishing.py, on the same
~2-day cycle. Stdlib only.

Source: Cloudinary's public "client-side asset list" for one tag:
    https://res.cloudinary.com/<cloud_name>/image/list/<tag>.json
The cloud name comes from the repo variable CATCHES_SOURCE_URL (a full list URL
or just the cloud name), or else from data/catches-config.json ("cloud_name").

Each upload carries context metadata (angler, species, catch_date, caption)
sent by the form on fishing.html. Photos are served through Cloudinary URL
transformations (resized, auto format/quality), so nothing is downloaded into
the repo.

If no cloud name is configured, or the listing cannot be fetched, the script
exits 0 and leaves data/catches.json untouched. It never fails the workflow.
"""
import json, os, re, sys, time, urllib.request, urllib.error, datetime as dt
from urllib.parse import quote
from zoneinfo import ZoneInfo

ET = ZoneInfo("America/New_York")
ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
CONFIG = os.path.join(ROOT, "data", "catches-config.json")
OUT = os.path.join(ROOT, "data", "catches.json")
HIDDEN = os.path.join(ROOT, "data", "catches-hidden.json")
UA = {"User-Agent": "palms-islamorada-preview great catches (github.com/andy843m-creator)"}
PLACEHOLDERS = {"", "your_cloud_name", "your-cloud-name", "cloud_name", "xxx", "changeme"}
THUMB = "c_fill,g_auto,w_800,h_600,q_auto,f_auto"
FULL = "c_limit,w_1800,h_1800,q_auto,f_auto"
KEEP_DAYS = 3650  # safety: ignore nothing by age; gallery keeps all photos

def log(msg):
    print("[catches]", msg)

def read_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default
    except Exception as e:
        log(f"could not read {os.path.relpath(path, ROOT)}: {e}")
        return default

def resolve_source():
    cfg = read_json(CONFIG, {}) or {}
    tag = (cfg.get("tag") or "palms-great-catches").strip()
    env = (os.environ.get("CATCHES_SOURCE_URL") or "").strip()
    cloud = (cfg.get("cloud_name") or "").strip()
    if env:
        if env.startswith("http://") or env.startswith("https://") or env.startswith("file://"):
            m = re.search(r"res\.cloudinary\.com/([^/]+)/", env)
            cloud = m.group(1) if m else (cloud or (os.environ.get("CATCHES_CLOUD_NAME") or "").strip())
            return env, cloud, "CATCHES_SOURCE_URL"
        cloud = env  # variable holds just the cloud name
    if cloud.lower() in PLACEHOLDERS:
        return None, None, None
    if not re.fullmatch(r"[A-Za-z0-9_\-]+", cloud):
        log(f"cloud name looks invalid: {cloud!r}; skipping")
        return None, None, None
    return f"https://res.cloudinary.com/{cloud}/image/list/{quote(tag)}.json", cloud, "data/catches-config.json"

def fetch(url, attempts=3):
    last = None
    for i in range(attempts):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            last = e
            if i < attempts - 1:
                time.sleep(3 * (i + 1))
    raise last

def clean(s, n):
    s = re.sub(r"\s+", " ", str(s or "")).strip()
    s = "".join(ch for ch in s if ch.isprintable())
    return s[:n]

def context_of(res):
    ctx = res.get("context")
    if isinstance(ctx, dict):
        ctx = ctx.get("custom", ctx)
        return {str(k).lower(): v for k, v in ctx.items()} if isinstance(ctx, dict) else {}
    out = {}
    if isinstance(ctx, str):
        for part in re.split(r"(?<!\\)\|", ctx):
            if "=" in part:
                k, v = part.split("=", 1)
                out[k.strip().lower()] = v.replace("\\=", "=").replace("\\|", "|")
    return out

def parse_created(res):
    raw = res.get("created_at") or ""
    try:
        return dt.datetime.fromisoformat(raw.replace("Z", "+00:00")).astimezone(ET)
    except Exception:
        v = res.get("version")
        if isinstance(v, (int, float)):
            return dt.datetime.fromtimestamp(v, ET)
    return None

def catch_date(ctx, created):
    raw = clean(ctx.get("catch_date") or ctx.get("date"), 10)
    try:
        d = dt.date.fromisoformat(raw)
        today = dt.datetime.now(ET).date()
        if dt.date(2000, 1, 1) <= d <= today + dt.timedelta(days=1):
            return d
    except Exception:
        pass
    return created.date() if created else None

def fmt_date(d):
    return f"{d.strftime('%b')} {d.day}, {d.year}" if d else ""

def img_url(cloud, res, transform):
    pid = res["public_id"]
    fmt = res.get("format") or "jpg"
    ver = f"v{res['version']}/" if res.get("version") else ""
    path = "/".join(quote(p, safe="") for p in pid.split("/"))
    return f"https://res.cloudinary.com/{cloud}/image/upload/{transform}/{ver}{path}.{fmt}"

def main():
    url, cloud, origin = resolve_source()
    if not url:
        log("no Cloudinary cloud name configured (CATCHES_SOURCE_URL or data/catches-config.json); skipping, data/catches.json left untouched")
        return 0
    try:
        data = fetch(url)
        resources = data.get("resources")
        if not isinstance(resources, list):
            raise ValueError("listing has no 'resources' array")
    except Exception as e:
        log(f"could not fetch listing ({e}); skipping, data/catches.json left untouched")
        return 0
    if not cloud:
        log("could not tell the cloud name from the listing URL; skipping")
        return 0

    hidden_raw = read_json(HIDDEN, {}) or {}
    hidden = set(str(x).strip() for x in (hidden_raw.get("hidden") or []) if str(x).strip())
    now = dt.datetime.now(ET)
    week_ago = now - dt.timedelta(days=7)
    photos, new_week, skipped_hidden = [], 0, 0
    for res in resources:
        pid = res.get("public_id")
        if not pid or res.get("type", "upload") != "upload":
            continue
        if pid in hidden or res.get("asset_id") in hidden:
            skipped_hidden += 1
            continue
        created = parse_created(res)
        ctx = context_of(res)
        angler = clean(ctx.get("angler") or ctx.get("name"), 40) or "Anonymous"
        angler = angler.split(" ")[0] if angler != "Anonymous" else angler
        cdate = catch_date(ctx, created)
        photos.append({
            "id": pid,
            "photo": img_url(cloud, res, THUMB),
            "full": img_url(cloud, res, FULL),
            "angler": angler,
            "species": clean(ctx.get("species"), 60),
            "date": cdate.isoformat() if cdate else "",
            "date_label": fmt_date(cdate),
            "caption": clean(ctx.get("caption"), 200),
            "added": created.isoformat(timespec="minutes") if created else "",
            "width": res.get("width"), "height": res.get("height"),
        })
        if created and created >= week_ago:
            new_week += 1
    photos.sort(key=lambda p: p["added"] or "", reverse=True)
    out = {
        "generated": now.isoformat(timespec="minutes"),
        "generated_label": f"{now.strftime('%A, %B')} {now.day}, {now.year} at {now.strftime('%I:%M %p').lstrip('0')} ET",
        "source": "cloudinary",
        "new_this_week": new_week,
        "photos": photos,
    }
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
        f.write("\n")
    os.replace(tmp, OUT)
    log(f"wrote data/catches.json from {origin}: {len(photos)} photos, {new_week} new this week, {skipped_hidden} hidden by blocklist")
    write_digest(out)
    return 0

def write_digest(out):
    """Optional email digest text, written as a workflow artifact only. Nothing is sent."""
    path = os.environ.get("CATCHES_DIGEST_FILE")
    if not path:
        return
    n = out["new_this_week"]
    recent = [p for p in out["photos"] if p.get("added") and
              dt.datetime.fromisoformat(p["added"]) >= dt.datetime.now(ET) - dt.timedelta(days=7)]
    lines = []
    if n:
        lines.append(f"Subject: {n} new fishing photo{'s' if n != 1 else ''} this week at The Palms")
        lines.append("")
        lines.append(f"{n} new fishing photo{'s were' if n != 1 else ' was'} shared in Great Catches this week:")
        for p in recent:
            who = p["angler"]
            what = f" - {p['species']}" if p["species"] else ""
            lines.append(f"  * {who}{what} ({p['date_label']})")
        lines.append("")
        lines.append("See them: https://andy843m-creator.github.io/palms-islamorada-preview/fishing.html#great-catches")
    else:
        lines.append("No new fishing photos this week. (No digest would be sent.)")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")

if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:  # never break the fishing refresh
        log(f"unexpected error: {e}; data/catches.json left as is")
        sys.exit(0)
