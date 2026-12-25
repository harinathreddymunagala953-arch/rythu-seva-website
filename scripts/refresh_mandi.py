import json
import urllib.parse
import urllib.request
import datetime
import pathlib
import re

BASE = "https://api.dharun.dev/v1/mandi"
params = urllib.parse.urlencode({
    "state": "Andhra Pradesh",
    "district": "Nandyal",
    "limit": 1000,
})
request = urllib.request.Request(
    BASE + "?" + params,
    headers={"Accept": "application/json", "User-Agent": "RythuSeva-MandiDashboard/1.0"},
)
with urllib.request.urlopen(request, timeout=30) as response:
    payload = json.load(response)

if isinstance(payload, dict) and payload.get("error"):
    raise RuntimeError(str(payload["error"]))

rows = payload.get("data", []) if isinstance(payload, dict) else payload
if isinstance(rows, dict):
    rows = rows.get("items", rows.get("records", []))
if not isinstance(rows, list):
    raise RuntimeError("Unexpected mandi API response: expected a list of records")

def get(row, *keys):
    for key in keys:
        value = row.get(key)
        if value not in (None, ""):
            return value
    return ""

def crop_key(name):
    name = str(name or "").strip().lower()
    if re.search(r"paddy|\bdhan\b", name):
        return "paddy"
    if any(term in name for term in ("bengal gram", "gram (whole)", "gram(whole)", "chana", "chickpea")):
        return "bengal gram"
    if re.search(r"jowar|sorghum", name):
        return "jowar"
    if re.search(r"maize|\bcorn\b", name):
        return "maize"
    return ""

def price(value, field, commodity):
    try:
        number = float(str(value).replace(",", "").strip())
    except (TypeError, ValueError):
        raise ValueError(f"Invalid {field} for {commodity}: {value!r}")
    if number <= 0:
        raise ValueError(f"Non-positive {field} for {commodity}: {value!r}")
    return int(number) if number.is_integer() else number

clean = []
for row in rows:
    if not isinstance(row, dict):
        continue
    commodity = str(get(row, "commodity", "commodity_name", "crop")).strip()
    if not crop_key(commodity):
        continue
    minimum = price(get(row, "min_price", "min_price_rs", "min"), "minimum price", commodity)
    modal = price(get(row, "modal_price", "modal_price_rs", "modal"), "modal price", commodity)
    maximum = price(get(row, "max_price", "max_price_rs", "max"), "maximum price", commodity)
    if not minimum <= modal <= maximum:
        raise ValueError(f"Inconsistent min/modal/max prices for {commodity}: {minimum}/{modal}/{maximum}")
    arrival = str(get(row, "arrival_date", "date", "price_date", "reported_date")).strip()
    market = str(get(row, "market", "market_name", "mandi")).strip()
    if not market or not arrival:
        raise ValueError(f"Missing market or arrival date for {commodity}; refusing to publish incomplete record")
    clean.append({
        "commodity": commodity,
        "variety": str(get(row, "variety", "variety_name")),
        "grade": str(get(row, "grade")),
        "market": market,
        "min_price": minimum,
        "modal_price": modal,
        "max_price": maximum,
        "arrival_date": arrival,
    })

if not clean:
    raise RuntimeError("No matching crop reports returned; refusing to publish an empty or fabricated feed")

out = {
    "generated_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "source": "AGMARKNET-derived data accessed through India API (third-party service)",
    "source_url": "https://api.dharun.dev/docs/mandi",
    "district": "Nandyal",
    "state": "Andhra Pradesh",
    "requested_crops": ["Paddy", "Bengal gram", "Jowar", "Maize"],
    "returned_crops": sorted({crop_key(item["commodity"]) for item in clean}),
    "data": clean,
}
pathlib.Path("data").mkdir(exist_ok=True)
pathlib.Path("data/mandi.json").write_text(
    json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
print(f"Wrote {len(clean)} validated records from {len(rows)} district records")
print("Crop coverage returned: " + ", ".join(out["returned_crops"]))
