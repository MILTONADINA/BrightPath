#!/usr/bin/env python3
"""Sprint 2 Functional Verification — BrightPath"""
import json, subprocess, os, sys

# Fixed hosted target: refuse before reading credentials or spawning curl.
if os.environ.get("BP_ALLOW_HOSTED_PROJECT") != "owner":
    print("REFUSED: this step reaches a hosted project and is an owner-run step; requires BP_ALLOW_HOSTED_PROJECT=owner.", file=sys.stderr)
    sys.exit(2)

BASE = "https://brightpath-backend-delta.vercel.app/api/v1"
JWT = os.environ.get("JWT_TOKEN", "")
TENANT = "5a2275bd-7158-4cc3-a3fd-5b6822eec642"
ORG = "49aefc24-dfb0-4857-a094-eb56d6e6aeb6"
CLASS_1 = "0b63a98a-0f75-469b-9797-4b97796336c1"
STUDENT_1 = "74231011-be41-49ba-b58d-4c8cf33378a2"
STUDENT_2 = "0382b83e-a55a-409a-b6a4-0fd15e10c525"
STUDENT_3 = "502c7f25-8c59-4cdf-b28e-8ebce5ef37f0"
SUBJECT_1 = "7a70cb33-faff-4b67-a51b-fdde777b97d0"
SUBJECT_2 = "b52258f9-3a04-4ea4-9ab2-3d3e576a8e3d"
ACADEMIC_YEAR = "7177c4b4-5d9f-43e2-8605-6c2ca53d5820"
TERM_1 = "7a6a436a-de4b-4ce6-9c11-f95bea13c116"
TODAY = "2026-03-31"

results = []

def api(method, path, data=None, auth=True):
    cmd = ["curl", "-s", "-X", method, f"{BASE}{path}", "-w", "\n__HTTP__%{{http_code}}".format()]
    if auth:
        cmd += ["-H", f"Authorization: Bearer {JWT}"]
    if data:
        cmd += ["-H", "Content-Type: application/json", "-d", json.dumps(data)]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        lines = r.stdout.strip().split("\n")
        http_line = [l for l in lines if l.startswith("__HTTP__")]
        http = int(http_line[0].replace("__HTTP__", "")) if http_line else 0
        body_str = "\n".join(l for l in lines if not l.startswith("__HTTP__"))
        try:
            return http, json.loads(body_str)
        except:
            return http, body_str
    except Exception as e:
        return 0, str(e)

def extract(body):
    """Extract data from wrapped response {success, data, meta}"""
    if isinstance(body, dict):
        inner = body.get("data", body)
        if isinstance(inner, dict) and "data" in inner:
            return inner["data"]
        return inner
    return body

def test(journey, name, passed, detail=""):
    status = "PASS" if passed else "FAIL"
    results.append((journey, name, status, detail))
    mark = "+" if passed else "X"
    print(f"  [{mark}] {name}" + (f" — {detail}" if detail and not passed else ""))

# ============================================================
print("=" * 60)
print("JOURNEY 1 — Authentication & Security")
print("=" * 60)

h, b = api("GET", "/students?limit=1")
test("J1", "1.1 Authenticated access works", h == 200)

h, _ = api("GET", "/students", auth=False)
test("J1", "1.2 Unauthenticated blocked (401)", h == 401, f"got {h}")

h, b = api("GET", "/students?limit=5")
items = extract(b) if h == 200 else []
if isinstance(items, list) and items:
    all_match = all(s.get("tenant_id") == TENANT for s in items)
    test("J1", "1.3 Cross-tenant isolation", all_match)
else:
    test("J1", "1.3 Cross-tenant isolation", False, "no items")

# Mass assignment test
h, b = api("POST", "/students", {
    "first_name": "Security", "last_name": "Test",
    "admission_number": "SEC-TEST-001",
    "date_of_birth": "2015-01-01", "gender": "male",
    "enrollment_date": "2026-01-01",
    "tenant_id": TENANT, "organization_id": ORG
})
SEC_STUDENT_ID = ""
if h == 201:
    inner = extract(b)
    tid = inner.get("tenant_id", "") if isinstance(inner, dict) else ""
    SEC_STUDENT_ID = inner.get("id", "") if isinstance(inner, dict) else ""
    test("J1", "1.4 Student creation works", tid == TENANT)
else:
    test("J1", f"1.4 Student creation (HTTP {h})", False, str(b)[:100])

h, _ = api("GET", "/students?search=%27%3BDROP%20TABLE%3B--")
test("J1", "1.5 SQL injection safe (not 500)", h != 500, f"got {h}")

h, b = api("GET", "/app/version-check?platform=android&currentVersion=1.0.0", auth=False)
inner = extract(b) if h == 200 else {}
test("J1", "1.6 App version (public, 200)", h == 200 and "minimumVersion" in (inner or {}))

# ============================================================
print("\n" + "=" * 60)
print("JOURNEY 2 — Admin Features")
print("=" * 60)

h, b = api("GET", "/analytics/dashboard/stats")
inner = extract(b) if h == 200 else None
test("J2", f"2.1 Dashboard stats (HTTP {h})", h == 200, str(inner)[:100] if inner else "")

h, b = api("GET", "/analytics/insights")
test("J2", f"2.2 AI insights (HTTP {h}, not 500)", h != 500)

h, b = api("GET", "/students?page=1&limit=10")
items = extract(b) if h == 200 else []
count = len(items) if isinstance(items, list) else 0
test("J2", f"2.3 Student list ({count} students)", count > 0)

h, b = api("POST", "/academic/years", {"year": "invalid"})
test("J2", f"2.4 DTO validation (HTTP {h})", h in [400, 422], str(b)[:100])

h, b = api("GET", "/finance/stats")
test("J2", f"2.5 Financial stats (HTTP {h})", h == 200)

# ============================================================
print("\n" + "=" * 60)
print("JOURNEY 3 — Teacher/Attendance/Grades")
print("=" * 60)

# Try various attendance endpoints
h, b = api("POST", "/attendance/records/bulk", {
    "class_id": CLASS_1, "date": TODAY, "session_type": "full_day",
    "entries": [
        {"student_id": STUDENT_1, "status": "present"},
        {"student_id": STUDENT_2, "status": "absent"},
        {"student_id": STUDENT_3, "status": "present"}
    ]
})
if h not in [200, 201]:
    h, b = api("POST", "/attendance/entries/bulk", {
        "class_id": CLASS_1, "date": TODAY,
        "entries": [
            {"student_id": STUDENT_1, "status": "present"},
            {"student_id": STUDENT_2, "status": "absent"},
        ]
    })
if h not in [200, 201]:
    h, b = api("POST", "/attendance/records", {
        "class_id": CLASS_1, "date": TODAY, "session_type": "full_day"
    })
test("J3", f"3.1 Attendance creation (HTTP {h})", h in [200, 201], str(b)[:150])

# Idempotency
h2, _ = api("POST", "/attendance/records/bulk", {
    "class_id": CLASS_1, "date": TODAY, "session_type": "full_day",
    "entries": [{"student_id": STUDENT_1, "status": "present"}]
})
test("J3", f"3.2 Attendance idempotency (HTTP {h2}, not 500)", h2 != 500)

# Assessment
h, b = api("POST", "/assessments", {
    "tenant_id": TENANT, "name": "Sprint 2 Test Assessment",
    "type": "exam", "subject_id": SUBJECT_2,
    "class_section_id": CLASS_1, "term_id": TERM_1,
    "total_marks": 100, "status": "draft"
})
ASSESSMENT_ID = ""
if h in [200, 201]:
    inner = extract(b)
    ASSESSMENT_ID = inner.get("id", "") if isinstance(inner, dict) else ""
    test("J3", "3.3 Assessment created", bool(ASSESSMENT_ID))
else:
    test("J3", f"3.3 Assessment creation (HTTP {h})", False, str(b)[:150])

# Grade
if ASSESSMENT_ID:
    h, b = api("POST", "/grades", {
        "tenant_id": TENANT, "student_id": STUDENT_1,
        "subject_id": SUBJECT_2, "assessment_id": ASSESSMENT_ID,
        "class_id": CLASS_1, "term_id": TERM_1,
        "marks_obtained": 85, "max_marks": 100
    })
    test("J3", f"3.4 Grade entry valid (HTTP {h})", h in [200, 201])

    h, _ = api("POST", "/grades", {
        "tenant_id": TENANT, "student_id": STUDENT_2,
        "subject_id": SUBJECT_2, "assessment_id": ASSESSMENT_ID,
        "class_id": CLASS_1, "term_id": TERM_1,
        "marks_obtained": 101, "max_marks": 100
    })
    test("J3", f"3.5 Over-max grade rejected (HTTP {h})", h in [400, 422], f"got {h}")
else:
    test("J3", "3.4 Grade entry (skipped)", False)
    test("J3", "3.5 Over-max grade (skipped)", False)

# ============================================================
print("\n" + "=" * 60)
print("JOURNEY 4 — Payment Flow")
print("=" * 60)

h, b = api("POST", "/finance/invoices", {
    "student_id": STUDENT_1,
    "items": [{"description": "Sprint 2 Test Fee", "quantity": 1, "unit_price": 5000}]
})
INVOICE_ID = ""
if h in [200, 201]:
    inner = extract(b)
    INVOICE_ID = inner.get("id", "") if isinstance(inner, dict) else ""
    test("J4", "4.1 Invoice created", bool(INVOICE_ID))
else:
    test("J4", f"4.1 Invoice creation (HTTP {h})", False, str(b)[:150])

if INVOICE_ID:
    h, b = api("POST", "/finance/payments", {
        "student_id": STUDENT_1, "amount": 5000,
        "payment_method": "mpesa", "payment_reference": "SPRINT2-REF-001",
        "invoice_id": INVOICE_ID
    })
    PAYMENT_ID = ""
    if h in [200, 201]:
        inner = extract(b)
        PAYMENT_ID = inner.get("id", "") if isinstance(inner, dict) else ""
        test("J4", "4.2 Payment recorded", bool(PAYMENT_ID))
    else:
        test("J4", f"4.2 Payment (HTTP {h})", False, str(b)[:150])

    h, _ = api("POST", "/finance/payments", {
        "student_id": STUDENT_1, "amount": 5000,
        "payment_method": "mpesa", "payment_reference": "SPRINT2-REF-001"
    })
    test("J4", f"4.3 Duplicate ref rejected (HTTP {h})", h in [400, 409, 429])
else:
    test("J4", "4.2 Payment (no invoice)", False)
    test("J4", "4.3 Duplicate ref (skipped)", False)

# ============================================================
print("\n" + "=" * 60)
print("JOURNEY 5 — Notifications")
print("=" * 60)

h, _ = api("POST", "/notifications/device-token", {"token": "sprint2-fcm-test", "platform": "android"})
test("J5", f"5.1 FCM token registration (HTTP {h})", h in [200, 201, 204])

h, _ = api("POST", "/notifications/device-token", {"token": "sprint2-fcm-test", "platform": "android"})
test("J5", f"5.2 FCM token upsert (HTTP {h})", h in [200, 201, 204])

h, b = api("GET", "/notifications/preferences")
test("J5", f"5.3 Get preferences (HTTP {h})", h == 200)

h, _ = api("PATCH", "/notifications/preferences", {"push_attendance": False})
test("J5", f"5.4 Update preferences (HTTP {h})", h in [200, 204])

api("PATCH", "/notifications/preferences", {"push_attendance": True})

# ============================================================
print("\n" + "=" * 60)
print("JOURNEY 6 — Offline Sync")
print("=" * 60)

h, b = api("POST", "/sync/offline-pack", {"tables": ["students", "classes", "subjects"]})
test("J6", f"6.1 Offline pack (HTTP {h})", h == 200, str(b)[:150] if h != 200 else "")

h, b = api("POST", "/sync/attendance_records", {
    "class_id": CLASS_1, "date": "2026-03-29", "session_type": "full_day"
})
test("J6", f"6.2 Sync push (HTTP {h})", h in [200, 201], str(b)[:150] if h not in [200, 201] else "")

# ============================================================
print("\n" + "=" * 60)
print("JOURNEY 7 — Messaging")
print("=" * 60)

h, b = api("GET", "/communication/messages")
test("J7", f"7.1 List messages (HTTP {h})", h == 200)

h, b = api("POST", "/communication/messages", {
    "recipient_id": STUDENT_1, "subject": "Sprint 2 Test",
    "body": "Functional verification message"
})
test("J7", f"7.2 Create message (HTTP {h})", h in [200, 201], str(b)[:100] if h not in [200, 201] else "")

# ============================================================
print("\n" + "=" * 60)
print("JOURNEY 8 — Version Check (Public)")
print("=" * 60)

h, b = api("GET", "/app/version-check?platform=android&currentVersion=1.0.0", auth=False)
inner = extract(b) if h == 200 else {}
has_fields = isinstance(inner, dict) and "minimumVersion" in inner and "isForceUpdate" in inner
test("J8", "8.1 Version check (public, correct shape)", h == 200 and has_fields)

# ============================================================
# CLEANUP
if SEC_STUDENT_ID:
    api("DELETE", f"/students/{SEC_STUDENT_ID}")
    print(f"\nCleanup: deleted test student {SEC_STUDENT_ID[:8]}...")

# ============================================================
print("\n" + "=" * 60)
print("SPRINT 2 RESULTS SUMMARY")
print("=" * 60)

jnames = {
    "J1": "Auth & Security", "J2": "Admin Features",
    "J3": "Teacher Features", "J4": "Payment Flow",
    "J5": "Notifications", "J6": "Offline Sync",
    "J7": "Messaging", "J8": "Version Check"
}

journeys = {}
for j, name, status, detail in results:
    if j not in journeys:
        journeys[j] = {"pass": 0, "fail": 0}
    journeys[j]["pass" if status == "PASS" else "fail"] += 1

total_pass = sum(j["pass"] for j in journeys.values())
total_fail = sum(j["fail"] for j in journeys.values())
total = total_pass + total_fail

print(f"\n{'Journey':<25} {'Tests':<8} {'Pass':<8} {'Fail':<8}")
print("-" * 49)
for j in sorted(journeys.keys()):
    d = journeys[j]
    t = d["pass"] + d["fail"]
    print(f"{jnames.get(j,j):<25} {t:<8} {d['pass']:<8} {d['fail']:<8}")
print("-" * 49)
print(f"{'TOTAL':<25} {total:<8} {total_pass:<8} {total_fail:<8}")

if total_fail > 0:
    print("\nFAILURES:")
    for j, name, status, detail in results:
        if status == "FAIL":
            print(f"  [{jnames.get(j,j)}] {name}")
            if detail:
                print(f"    Detail: {detail}")

print(f"\nPASS RATE: {total_pass}/{total} ({100*total_pass//max(total,1)}%)")
print(f"VERDICT: {'PASS' if total_fail == 0 else 'NEEDS FIXES — see failures above'}")
