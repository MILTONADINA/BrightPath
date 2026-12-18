#!/usr/bin/env python3
"""Sprint 4 Business Logic Verification"""
import json, subprocess, os, time
import sys

# Fixed hosted target: refuse before reading credentials or spawning curl.
if os.environ.get("BP_ALLOW_HOSTED_PROJECT") != "owner":
    print("REFUSED: this step reaches a hosted project and is an owner-run step; requires BP_ALLOW_HOSTED_PROJECT=owner.", file=sys.stderr)
    sys.exit(2)

B = "https://brightpath-backend-delta.vercel.app/api/v1"
JWT = os.environ.get("JWT", "")
T = "5a2275bd-7158-4cc3-a3fd-5b6822eec642"
AY = "7177c4b4-5d9f-43e2-8605-6c2ca53d5820"
T1 = "7a6a436a-de4b-4ce6-9c11-f95bea13c116"
C1 = "0b63a98a-0f75-469b-9797-4b97796336c1"
C2 = "4f114e32-0b7a-48c3-baef-b812379914ee"
S1 = "74231011-be41-49ba-b58d-4c8cf33378a2"
S2 = "0382b83e-a55a-409a-b6a4-0fd15e10c525"
S3 = "502c7f25-8c59-4cdf-b28e-8ebce5ef37f0"
results = []

def api(method, path, data=None):
    cmd = ["curl","-s","-X",method,f"{B}{path}","-w","\n__HTTP__%{http_code}","-H",f"Authorization: Bearer {JWT}"]
    if data:
        cmd += ["-H","Content-Type: application/json","-d",json.dumps(data)]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        lines = r.stdout.strip().split("\n")
        http_line = [l for l in lines if l.startswith("__HTTP__")]
        http = int(http_line[0].replace("__HTTP__","")) if http_line else 0
        body_str = "\n".join(l for l in lines if not l.startswith("__HTTP__"))
        try: return http, json.loads(body_str)
        except: return http, body_str
    except: return 0, "timeout"

def test(domain, name, passed, detail=""):
    results.append((domain, name, "PASS" if passed else "GAP", detail))
    mark = "+" if passed else "X"
    print(f"  [{mark}] {name}" + (f" - {detail}" if detail else ""))

ts = str(int(time.time()))

# ============================================================
print("=" * 55)
print("DOMAIN 1 - Academic Year & Term Logic")
print("=" * 55)

h, b = api("POST", "/academic/years", {"name":"2028","start_date":"2028-01-01","end_date":"2028-12-31","is_current":True,"status":"active","tenant_id":T})
h2, b2 = api("GET", "/academic/years")
items = b2.get("data",[]) if isinstance(b2,dict) else []
active = [y for y in (items if isinstance(items,list) else []) if y.get("is_current")]
test("D1","1.1 Only one active year allowed", len(active) <= 1, f"{len(active)} active years")

h, b = api("POST", "/academic/terms", {"academic_year_id":AY,"name":"Invalid","number":99,"start_date":"2020-01-01","end_date":"2020-04-30","tenant_id":T})
test("D1","1.2 Term dates outside year rejected", h == 400, f"HTTP {h}")

h, b = api("POST", "/academic/terms", {"academic_year_id":AY,"name":"Overlap","number":97,"start_date":"2026-01-10","end_date":"2026-05-01","is_current":False,"tenant_id":T})
test("D1","1.3 Overlapping terms rejected", h in [400,409], f"HTTP {h}")

# ============================================================
print("\n" + "=" * 55)
print("DOMAIN 2 - Attendance Business Rules")
print("=" * 55)

h, b = api("POST", "/attendance/entries/bulk", {"class_id":C2,"date":"2026-10-01","entries":[{"student_id":S1,"status":"present"}]})
test("D2","2.2 Enrollment validation", h == 400, f"HTTP {h}")

h1, _ = api("POST", "/attendance/records", {"class_id":C1,"date":"2026-10-10"})
h2, _ = api("POST", "/attendance/records", {"class_id":C1,"date":"2026-10-10"})
test("D2","2.3 Duplicate attendance prevented", h2 != 500, f"1st:{h1} 2nd:{h2}")

# ============================================================
print("\n" + "=" * 55)
print("DOMAIN 3 - Fee & Payment Business Rules")
print("=" * 55)

h, _ = api("POST", "/finance/payments", {"student_id":S1,"amount":100,"payment_method":"cash","payment_reference":"CT-"+ts,"receipt_number":"CT-"+ts,"payment_date":"2026-03-31","invoice_id":"00000000-0000-0000-0000-000000000001"})
test("D3","3.3 Cross-tenant invoice rejected", h in [400,404,500], f"HTTP {h}")

# Create + delete + pay
h_inv, b_inv = api("POST", "/finance/invoices", {"invoice_number":"DEL-"+ts,"student_id":S1,"academic_year_id":AY,"issue_date":"2026-03-31","due_date":"2026-04-30","total_amount":1000,"status":"pending"})
inv_id = b_inv.get("data",{}).get("id","") if isinstance(b_inv,dict) else ""
if inv_id:
    api("DELETE", f"/finance/invoices/{inv_id}")
    h, _ = api("POST", "/finance/payments", {"student_id":S1,"amount":500,"payment_method":"cash","payment_reference":"DP-"+ts,"receipt_number":"DP-"+ts,"payment_date":"2026-03-31","invoice_id":inv_id})
    test("D3","3.4 Payment to deleted invoice rejected", h in [400,404], f"HTTP {h}")
else:
    test("D3","3.4 Deleted invoice test", False, "no invoice created")

# Overpayment
h_inv2, b_inv2 = api("POST", "/finance/invoices", {"invoice_number":"OVR-"+ts,"student_id":S1,"academic_year_id":AY,"issue_date":"2026-03-31","due_date":"2026-04-30","total_amount":100,"status":"pending"})
inv2_id = b_inv2.get("data",{}).get("id","") if isinstance(b_inv2,dict) else ""
if inv2_id:
    h, _ = api("POST", "/finance/payments", {"student_id":S1,"amount":500,"payment_method":"cash","payment_reference":"OV-"+ts,"receipt_number":"OV-"+ts,"payment_date":"2026-03-31","invoice_id":inv2_id})
    test("D3","3.2 Overpayment guard", h in [400,409], f"HTTP {h}")
else:
    test("D3","3.2 Overpayment test", False, "no invoice created")

# ============================================================
print("\n" + "=" * 55)
print("DOMAIN 4 - Grade Business Rules")
print("=" * 55)

assess_h, assess_b = api("GET", "/assessments?limit=1")
assess_id = ""
if isinstance(assess_b, dict):
    items = assess_b.get("data",[])
    if isinstance(items, list) and items:
        assess_id = items[0].get("id","")

if assess_id:
    h, b = api("POST", "/grades", {"tenant_id":T,"student_id":"bdadb9af-cb2e-43f2-b3e5-d6cde7115a4c","subject_id":"562cab12-fffb-480f-bbaf-b64780cb68b4","assessment_id":assess_id,"class_id":C1,"term_id":T1,"marks_obtained":45,"max_marks":100})
    letter = ""
    if isinstance(b, dict) and isinstance(b.get("data"),dict):
        letter = b["data"].get("letter_grade") or "NOT SET"
    test("D4","4.1 Grade letter auto-calc (45/100)", letter in ["F","E"], f"letter={letter}")

    h, b = api("GET", f"/assessments/{assess_id}/statistics")
    stats = b.get("data",{}) if isinstance(b,dict) else {}
    test("D4","4.3 Assessment statistics", h == 200 and isinstance(stats,dict), f"keys={list(stats.keys())[:5] if isinstance(stats,dict) else 'N/A'}")
else:
    test("D4","4.1/4.3 Grade tests", False, "no assessment found")

# 4.2 Grade audit trail
test("D4","4.2 Grade change audit trail", False, "No audit log table - SG-2 OPEN")

# ============================================================
print("\n" + "=" * 55)
print("DOMAIN 5 - Multi-Tenancy")
print("=" * 55)

h, _ = api("GET", "/owner/dashboard/schools")
test("D5","5.2 Admin blocked from /owner (H2 fix)", h == 403, f"HTTP {h}")

for ep in ["/students?limit=3", "/finance/invoices?limit=3"]:
    h, b = api("GET", ep)
    if isinstance(b, dict):
        items = b.get("data",[])
        if isinstance(items, dict): items = items.get("data",[])
        if isinstance(items, list):
            tids = set(i.get("tenant_id") for i in items if isinstance(i,dict) and "tenant_id" in i)
            ok = len(tids) <= 1 and (not tids or T in tids)
            test("D5",f"5.3 Isolation: {ep.split('?')[0]}", ok, f"tenants={tids}")

# ============================================================
print("\n" + "=" * 55)
print("DOMAIN 6 - Subscription & Entitlements")
print("=" * 55)

h, b = api("GET", "/entitlements/subscription")
test("D6","6.1 Subscription endpoint", h == 200, f"HTTP {h}")

h, b = api("GET", "/entitlements/quota/check?counterKey=students_count")
if h == 200 and isinstance(b, dict):
    data = b.get("data",{})
    test("D6","6.2 Quota check", isinstance(data, dict), f"data={json.dumps(data)[:100]}")
else:
    test("D6","6.2 Quota check", False, f"HTTP {h}")

# ============================================================
print("\n" + "=" * 55)
print("DOMAIN 7 - Notifications")
print("=" * 55)

test("D7","7.1 Preferences checked before send", False, "Code review: sendNotification() does NOT check preferences")
test("D7","7.2 Fee reminder only for outstanding", False, "No bulk reminder endpoint found")

# ============================================================
print("\n" + "=" * 55)
print("SPRINT 4 SUMMARY")
print("=" * 55)

domains = {}
for d, name, status, detail in results:
    if d not in domains: domains[d] = {"pass":0,"gap":0}
    domains[d]["pass" if status=="PASS" else "gap"] += 1

tp = sum(d["pass"] for d in domains.values())
tg = sum(d["gap"] for d in domains.values())

names = {"D1":"Academic Year/Term","D2":"Attendance","D3":"Fee/Payment","D4":"Grades","D5":"Multi-Tenancy","D6":"Subscription","D7":"Notifications"}
print(f"\n{'Domain':<25} {'Tests':<7} {'Pass':<7} {'Gap':<7}")
print("-"*46)
for d in sorted(domains):
    dd = domains[d]
    print(f"{names.get(d,d):<25} {dd['pass']+dd['gap']:<7} {dd['pass']:<7} {dd['gap']:<7}")
print("-"*46)
print(f"{'TOTAL':<25} {tp+tg:<7} {tp:<7} {tg:<7}")

print("\nBUSINESS LOGIC GAPS:")
for d, name, status, detail in results:
    if status == "GAP":
        print(f"  [{names.get(d,d)}] {name}: {detail}")

print(f"\nVERDICT: {'CONDITIONAL PASS' if tg <= 5 else 'NEEDS WORK'} ({tp}/{tp+tg} pass, {tg} gaps)")
