import json, os, urllib.parse, urllib.request, datetime, pathlib, sys
base="https://api.dharun.dev/v1/mandi"
params=urllib.parse.urlencode({"state":"Andhra Pradesh","district":"Nandyal","limit":1000})
req=urllib.request.Request(base+"?"+params,headers={"Accept":"application/json","User-Agent":"RythuSeva-MandiDashboard/0.3"})
with urllib.request.urlopen(req,timeout=30) as response:
    payload=json.load(response)
if isinstance(payload,dict) and payload.get("error"):
    raise RuntimeError(payload["error"])
rows=payload.get("data",[]) if isinstance(payload,dict) else payload
if isinstance(rows,dict):
    rows=rows.get("items",rows.get("records",[]))
if not isinstance(rows,list):
    raise RuntimeError("Unexpected mandi API response: data is not a list")
wanted=("paddy","dhan","bengal gram","gram","chana","chickpea","jowar","sorghum","maize","corn")
def get(row,*keys):
    for key in keys:
        if row.get(key) is not None: return row[key]
    return ""
clean=[]
for row in rows:
    commodity=str(get(row,"commodity","commodity_name","crop"))
    if not any(term in commodity.lower() for term in wanted): continue
    clean.append({
      "commodity":commodity,
      "variety":get(row,"variety","variety_name"),
      "grade":get(row,"grade"),
      "market":get(row,"market","market_name","mandi"),
      "min_price":get(row,"min_price","min_price_rs","min"),
      "modal_price":get(row,"modal_price","modal_price_rs","modal"),
      "max_price":get(row,"max_price","max_price_rs","max"),
      "arrival_date":get(row,"arrival_date","date","price_date","reported_date")
    })
out={"generated_at_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"source":"AGMARKNET via data.gov.in, accessed through India API","source_url":"https://api.dharun.dev/docs/mandi","district":"Nandyal","state":"Andhra Pradesh","data":clean}
pathlib.Path("data").mkdir(exist_ok=True)
pathlib.Path("data/mandi.json").write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(f"Wrote {len(clean)} filtered crop records from {len(rows)} district records")
if not clean: raise RuntimeError("No matching crop reports returned; refusing to publish an empty or fabricated feed.")
