"""Validate supplied primary bytes, coverage and references, not control conformance.

Read-only, offline; Python stdlib plus pdftotext. No provider or lab inspection.
"""

from collections import Counter
import hashlib
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
DOCUMENT = Path(__file__).with_suffix(".md").with_name(
    "defense-p04-advisory-mapping-20261207.md"
)
SPEC = ROOT / "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"
GATES = ROOT / "scripts/ci-local-gates.sh"
EXPECTED_ROWS = (
    [f"R{i:02d}" for i in range(1, 6)]
    + [f"I{i:02d}" for i in range(1, 6)]
    + [f"T{i:02d}" for i in range(1, 10)]
    + ["U01"]
)
EXPECTED_TASKS = [f"A{i:02d}" for i in range(1, 14)]
STATUSES = {"MET", "PARTIAL", "NOT MET", "NOT APPLICABLE"}
CITATION = re.compile(r"`([^`\n]+):(\d+)(?:-(\d+))?`")
LAB_CITATIONS = {
    Path("/Users/milto/Projects/BrightPath-runtime/security-lab/RUNBOOK.md"),
    Path("/Users/milto/Projects/BrightPath-runtime/security-lab/findings/FINDINGS-LEDGER.md"),
}
SOURCE = Path(
    "/Users/milto/Projects/BrightPath-runtime/security-lab/evidence/20261207/"
    "ic3-csa-2026-261113"
)
PDF_DIGEST = "9daa102a5996410d7bf39f828bf101c8434a20312338da3fa8346d9b2e9ef58f"
ARCHIVE = "## Secondary-source section — preserved historical review"
ARCHIVE_DIGEST = "24d0bf62edc4533294ffe8b003f906839d744b0abef0f2c04c2e9ed1f62bcfc3"
PRIMARY_ROWS = (
    [f"M{i:02d}" for i in range(1, 24)]
    + [f"Q{i:02d}" for i in range(1, 54)]
    + [f"C{i:02d}" for i in range(1, 8)]
    + [f"J{i:02d}" for i in range(1, 13)]
    + [f"E{i:02d}" for i in range(1, 9)]
)
PRIMARY_STATUSES = {
    "MET", "PARTIAL", "NOT MET", "NOT APPLICABLE BEFORE DEPLOYMENT", "OUT OF SCOPE"
}
FOLLOWUPS = [f"F{i:02d}" for i in range(1, 13)]
ATTACK = re.compile(r"\bT\d{4,5}(?:\.\d{3})?\b")
PHASE_IDS = [
    "T1595 T1580 T1087.004 T1069.003 T1526",
    "T1190 T1078 T1133 T1195 T1199 T1606.002 T1552.001",
    "T1505.003 T1078.004 T1098.001 T1574.001 T1036.005 T1105 T1059",
    "T1134.001 T1098.003 T1552.005 T1606.002 T1606 T1190 T11558.003",
    "T1518.001 T1555 T1087.002 T1552.006 T1059.001",
    "T1550.003 T1550.002 T1021.006 T1557.001",
    "T1114.002 T1555.006 T1530 T1005 T1074.001 T1074.002 T1059",
    "T1090 T1090.003 T1572 T1071.001",
]
INDICATOR_COUNTS = [1, 3, 3, 9, 3, 4, 1, 1, 4, 1, 1, 2]


def primary_pages():
    result = {}

    def assign(prefix, start, end, pages):
        for number in range(start, end + 1):
            result[f"{prefix}{number:02d}"] = pages

    assign("M", 1, 7, [9])
    assign("M", 8, 18, [10])
    assign("M", 19, 20, [11])
    result.update(M21=[6, 13], M22=[8, 13], M23=[13])
    assign("Q", 1, 11, [3])
    assign("Q", 13, 28, [4])
    assign("Q", 30, 31, [4])
    assign("Q", 33, 47, [5])
    assign("Q", 49, 53, [6])
    result.update(Q12=[3, 4], Q29=[4, 5], Q32=[4, 5], Q48=[5, 6])
    assign("C", 2, 5, [2])
    result.update(C01=[1, 2], C06=[3], C07=[1, 2])
    assign("J", 1, 3, [6])
    assign("J", 4, 10, [7])
    result.update(J11=[7, 8], J12=[8])
    assign("E", 1, 5, [8])
    result.update(E06=[8, 9], E07=[9], E08=[9])
    return result


def require(condition, message):
    if not condition:
        raise ValueError(message)


def normalize_tables(text):
    return "\n".join(
        "| " + " | ".join(cell.strip() for cell in line.split("|")[1:-1]) + " |"
        if line.startswith("|") else line
        for line in text.splitlines()
    )


def table_rows(text, pattern):
    return [
        [cell.strip() for cell in line.split("|")[1:-1]]
        for line in normalize_tables(text).splitlines()
        if re.match(pattern, line)
    ]


def check_structure(text):
    rows = table_rows(text, r"^\| [RITU]\d{2} \|")
    tasks = table_rows(text, r"^\| A\d{2} \|")
    require([row[0] for row in rows] == EXPECTED_ROWS, "row census/order differs")
    require([task[0] for task in tasks] == EXPECTED_TASKS, "task census/order differs")
    require(all(len(row) == 6 for row in rows), "mapping column count differs")
    require(all(len(task) == 4 for task in tasks), "task column count differs")
    require(
        text.index("## Mapping table") < text.index("## Concrete follow-ups"),
        "mapping must precede task list",
    )
    ranks = []
    for task in tasks:
        match = re.match(r"P([012]);", task[1])
        if match is None:
            raise ValueError(f"invalid risk priority: {task[0]}")
        ranks.append(int(match.group(1)))
    require(ranks == sorted(ranks), "tasks are not risk ordered")
    referenced = set()
    statuses = Counter()
    for row in rows:
        require("SECONDARY-SOURCE" in row[1], f"{row[0]} lacks source label")
        status, separator, explanation = row[4].partition(" — ")
        require(status in STATUSES and separator and explanation, "invalid status/gap")
        statuses[status] += 1
        links = set(re.findall(r"\bA\d{2}\b", row[5]))
        require(links <= set(EXPECTED_TASKS), "unresolved follow-up")
        if status in {"PARTIAL", "NOT MET"}:
            require(bool(links), f"{row[0]} has no concrete follow-up")
        referenced.update(links)
    require(referenced == set(EXPECTED_TASKS), "unlinked task")
    require("IC3 CSA 2026-261113" in text, "source identifier lost")
    require(
        "primary advisory was NOT obtained" in " ".join(text.split()),
        "primary limitation lost",
    )
    return len(rows), len(tasks), statuses


def check_archive_preservation(text):
    archive = text[text.index("## Mapping table"):]
    archive = re.sub(r"^\|[- |]+\|\s*$", "", archive, flags=re.M)
    archive = re.sub(r"\s+", "", archive)
    require(
        hashlib.sha256(archive.encode("utf-8")).hexdigest() == ARCHIVE_DIGEST,
        "reviewed secondary archive changed beyond Markdown formatting",
    )


def check_references(text):
    references = set(CITATION.findall(text))
    require(bool(references), "no file/line citations")
    for filename, start, end in references:
        path = Path(filename)
        if path.is_absolute():
            require(path in LAB_CITATIONS, "unexpected external citation")
            require(
                f"`{filename}:{start}" not in text.split(ARCHIVE)[0],
                "current evidence cannot depend on an uninspected lab file",
            )
            # Historical lab references are retained, not re-read under this task.
            continue
        else:
            path = ROOT / path
            require(path.resolve().is_relative_to(ROOT), "citation escapes checkout")
        require(path.is_file(), f"missing citation: {filename}")
        lines = len(path.read_text(encoding="utf-8").splitlines())
        require(1 <= int(start) <= int(end or start) <= lines, f"bad span: {filename}")
    clauses = set(re.findall(r"\bINV-[A-Z]+-\d{3}\b", text))
    headings = set(re.findall(r"^### (INV-[A-Z]+-\d{3})\b", SPEC.read_text(), re.M))
    require(clauses <= headings, f"unknown invariant: {clauses - headings}")
    gates = set(re.findall(r"\[(\d+[a-z]?)\]", text))
    banners = set(re.findall(r'echo\s+"\[(\d+[a-z]?)\]', GATES.read_text()))
    require(gates <= banners, f"unknown gate: {gates - banners}")
    return len(references), len(clauses), len(gates)


def authenticate_source():
    pdf = SOURCE / "IC3-CSA-2026-261113.pdf"
    digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
    require(digest == PDF_DIGEST, "primary PDF digest differs")
    provenance = (SOURCE / "PROVENANCE.txt").read_text(encoding="utf-8")
    require(f"sha256: {digest}" in provenance, "provenance digest differs")
    require(
        "source: https://www.ic3.gov/CSA/2026/261113.pdf" in provenance,
        "publisher provenance URL differs",
    )
    extracted = subprocess.run(
        ["pdftotext", "-layout", str(pdf), "-"],
        check=True, capture_output=True, text=True,
    ).stdout
    supplied = (SOURCE / "IC3-CSA-2026-261113.txt").read_text(encoding="utf-8")

    def split_pages(text):
        parts = text.split("\f")
        if not parts[-1].strip():
            parts.pop()
        require(len(parts) == 13, "primary physical page count differs")
        require(all("TLP:CLEAR" in part for part in parts), "empty/unmarked page")
        return parts

    pages = split_pages(extracted)
    supplied_pages = split_pages(supplied)
    require(
        [part.split() for part in pages] == [part.split() for part in supplied_pages],
        "supplied text differs from authenticated PDF extraction",
    )
    first = " ".join(pages[0].split())
    require("FLASH-20261113-001" in first, "primary identifier differs")
    require("13 NOVEMBER 2026" in first, "primary date differs")
    require(
        "Threat Overview of ARTEX Autonomous Penetration Testing Framework" in first,
        "primary title differs",
    )
    ip = re.compile(r"\b\d{1,3}(?:(?:\[\.\]|\.)\d{1,3}){3}\b")
    ip_section = pages[5].split("IP Addresses", 1)[1] + pages[6].split("Domains", 1)[0]
    require(len(ip.findall(ip_section)) == sum(INDICATOR_COUNTS[:7]), "source IP census differs")
    domain = re.compile(r"\b(?:[a-z0-9-]+(?:\[\.\]|\.))+[a-z]{2,}\b")
    source_iocs = set(ip.findall(ip_section))
    # Page 8's reporting URLs are not IOCs. Stop at the Indicators boundary.
    indicator_text = "\n".join(
        pages[2:7] + [pages[7].split("Information Requested", 1)[0]]
    )
    source_iocs.update(domain.findall(indicator_text))
    domain_section = pages[6].split("Domains", 1)[1].split("Network and Behavioral Indicators", 1)[0]
    require(len(domain.findall(domain_section)) == INDICATOR_COUNTS[7], "source domain census differs")
    api_section = pages[6].split("Outbound API calls", 1)[1].split("HTTP request patterns", 1)[0]
    require(len(domain.findall(api_section)) == INDICATOR_COUNTS[8], "source API-host census differs")
    # Compare defanged and refanged forms without publishing any indicator value.
    source_iocs.update(value.replace("[.]", ".") for value in tuple(source_iocs))
    return pages, source_iocs


def check_primary(text, pages, source_iocs):
    require(text.count(ARCHIVE) == 1, "secondary archive boundary differs")
    current, _archive = text.split(ARCHIVE)
    require("## Primary advisory inventory" in current, "primary inventory missing")
    require(PDF_DIGEST in current, "document PDF digest missing")
    require("FLASH-20261113-001" in current, "primary identity missing")
    require("https://www.ic3.gov/CSA/2026/261113.pdf" in current, "publisher URL missing")
    rows = table_rows(current, r"^\| [MQCJE]\d{2} \|")
    require([row[0] for row in rows] == PRIMARY_ROWS, "primary row census/order differs")
    expected_pages = primary_pages()
    statuses = Counter()
    references = set()
    for row in rows:
        require(len(row) == 6, f"{row[0]} primary column count differs")
        require(row[1].startswith("PRIMARY-SOURCE; "), f"{row[0]} lacks primary source label")
        cited = re.search(r"\bpp?\. ([\d, ]+)(?:;|$)", row[1])
        if cited is None:
            raise ValueError(f"{row[0]} lacks page citation")
        numbers = [int(number) for number in re.findall(r"\d+", cited.group(1))]
        require(numbers == expected_pages[row[0]], f"{row[0]} primary pages differ")
        require(bool(CITATION.search(row[3])), f"{row[0]} lacks checkout evidence")
        require(not any(Path(c[0]).is_absolute() for c in CITATION.findall(row[3])), "external row evidence")
        status, sep, gap = row[4].partition(" — ")
        require(status in PRIMARY_STATUSES and sep and gap, f"{row[0]} invalid status/gap")
        if status == "NOT APPLICABLE BEFORE DEPLOYMENT":
            require("deploy" in gap.lower(), "missing deployment addition")
        statuses[status] += 1
        links = set(re.findall(r"\bF\d{2}\b", row[5]))
        require(links <= set(FOLLOWUPS), "unresolved primary follow-up")
        if status in {"PARTIAL", "NOT MET"}:
            require(bool(links), f"{row[0]} has no primary follow-up")
        references.update(links)
    require(references == set(FOLLOWUPS), "unlinked primary task")
    tasks = table_rows(current, r"^\| F\d{2} \|")
    require([task[0] for task in tasks] == FOLLOWUPS, "primary task census/order differs")
    ranks = []
    for task in tasks:
        require(len(task) == 4, "primary task columns differ")
        priority = re.fullmatch(r"P([012]); (code task|deployment-time task|owner decision); .+", task[1])
        if priority is None:
            raise ValueError("primary task missing risk/type/owner")
        ranks.append(int(priority.group(1)))
    require(ranks == sorted(ranks), "primary tasks are not risk ordered")
    reconciliation = table_rows(current, r"^\| S-[RITU]\d{2} \|")
    require([row[0] for row in reconciliation] == [f"S-{key}" for key in EXPECTED_ROWS], "secondary reconciliation census differs")
    for row in reconciliation:
        require(len(row) == 6, "reconciliation columns differ")
        require(re.match(r"(?:CONFIRMED|CHANGED|NOT IN PRIMARY); pp?\. ", row[1]), "reconciliation lacks disposition/page")
        require(bool(CITATION.search(row[3])), "reconciliation lacks checkout evidence")
        status, sep, gap = row[4].partition(" — ")
        require(status in PRIMARY_STATUSES and sep and gap, "reconciliation status/gap missing")
        links = set(re.findall(r"\bF\d{2}\b", row[5]))
        require(links <= set(FOLLOWUPS), "unresolved reconciliation follow-up")
        if status in {"PARTIAL", "NOT MET"}:
            require(bool(links), "reconciliation gap has no follow-up")
    phases = table_rows(current, r"^\| P[1-8] ")
    require(len(phases) == 8, "phase census differs")
    for index, phase in enumerate(phases):
        require(len(phase) == 3 and phase[0].startswith(f"P{index + 1} "), "phase order differs")
        require(ATTACK.findall(phase[2]) == PHASE_IDS[index].split(), "publisher ATT&CK phase transcription differs")
    require(set(ATTACK.findall("\n".join(pages))) == set(ATTACK.findall(" ".join(PHASE_IDS))), "source ATT&CK census differs")
    for row in rows:
        if row[0].startswith("Q"):
            number = int(row[0][1:])
            phase = next(index for index, bound in enumerate([5, 20, 27, 35, 39, 43, 49, 53], 1) if number <= bound)
            require(row[1].endswith(f"; P{phase}"), f"{row[0]} publisher phase differs")
    indicators = [row for row in rows if row[0].startswith("J")]
    for row, count in zip(indicators, INDICATOR_COUNTS):
        require(re.search(rf"\bcount={count}\b", row[2]), f"{row[0]} indicator count differs")
    require(not any(value in text for value in source_iocs), "indicator value copied into repository document")
    first_targets = current.split("## What an ARTEX-driven attacker would try first against BrightPath", 1)
    require(len(first_targets) == 2, "first-target section missing")
    target_rows = table_rows(first_targets[1].split("## Our own use of ARTEX in the lab")[0], r"^\| [1-6] ")
    surfaces = ["Partner/supplier portals", "Third-party integrations", "CI/CD and distribution infrastructure", "Employee applications", "Mobile backends", "Legacy services"]
    require(len(target_rows) == len(surfaces), "peripheral surface census differs")
    for row, surface in zip(target_rows, surfaces):
        require(surface in row[0] and bool(CITATION.search(row[2])) and "PARTIAL — " in row[2], "peripheral answer/evidence missing")
    lab = current.split("## Our own use of ARTEX in the lab", 1)
    require(len(lab) == 2, "lab checklist missing")
    for requirement in ["No lab assessment is made", "Console never reachable beyond loopback", "No credentials in the VM", "Egress limited to the explicitly authorized local synthetic target", "Source pinned to a reviewed commit"]:
        require(requirement in lab[1], "safe-lab requirement missing")
    return len(rows), len(tasks), len(reconciliation), statuses


def check_canaries(text, pages, source_iocs):
    text = normalize_tables(text)

    def drop_row(identifier):
        return re.sub(rf"^\| {identifier} \|.*\n", "", text, count=1, flags=re.M)

    mutants = [
        text.replace("Recommendation; SECONDARY-SOURCE", "Recommendation; PRIMARY", 1),
        text.replace("| A01, A02, A03, A10, A13 |", "| A99 |", 1),
        text.replace("| A13 | P2;", "| A13 | P0;", 1),
        drop_row("M20"), drop_row("Q53"), drop_row("C07"), drop_row("J01"), drop_row("E08"),
        drop_row("S-R01"),
        text.replace("PRIMARY-SOURCE; p. 9", "UNVERIFIED; p. 9", 1),
        text.replace("PRIMARY-SOURCE; p. 9", "PRIMARY-SOURCE; p. 8", 1),
        text.replace("count=9.", "count=8.", 1),
        text.replace("T11558.003", "T1558.003"),
        text.replace("| F04 |", "| F99 |", 1),
        text.replace("| F12 | P2;", "| F12 | P0;", 1),
        text.replace("| 5 Mobile backends", "| 5 Other backends", 1),
        text.replace("No credentials in the VM", "Credentials permitted in the VM", 1),
        text.replace("No lab assessment is made", "Lab assessment passed", 1),
        text.replace("RUNBOOK.md:6-16", "RUNBOOK.md:6-999999", 1),
        text + "\n" + sorted(source_iocs)[0],
    ]
    for index, mutant in enumerate(mutants, 1):
        require(mutant != text, f"ineffective verifier canary {index}")
        try:
            check_structure(mutant.split(ARCHIVE)[-1])
            check_primary(mutant, pages, source_iocs)
            check_archive_preservation(mutant)
        except ValueError:
            continue
        raise ValueError(f"verifier accepted hostile document canary {index}")
    return len(mutants)


def check_scope():
    commands = (
        ["git", "diff", "--name-only", "HEAD", "-z"],
        ["git", "ls-files", "--others", "--exclude-standard", "-z"],
    )
    changed = set()
    for command in commands:
        result = subprocess.run(command, cwd=ROOT, check=True, capture_output=True)
        changed.update(part for part in result.stdout.decode().split("\0") if part)
    require(all(path.startswith("docs/evidence/") for path in changed), "scope violation")
    subprocess.run(["git", "diff", "--check", "HEAD"], cwd=ROOT, check=True)
    return len(changed)


def main():
    text = DOCUMENT.read_text(encoding="utf-8")
    pages, source_iocs = authenticate_source()
    if sys.argv[1:] == ["--mutation-probe"]:
        text = text[:text.index("## Primary advisory inventory")] + text[text.index("## Reconciliation with the secondary-source rows"):]
    else:
        require(not sys.argv[1:], "unknown arguments")
    primary, followups, reconciled, primary_statuses = check_primary(text, pages, source_iocs)
    rows, tasks, statuses = check_structure(text.split(ARCHIVE)[1])
    check_archive_preservation(text)
    canaries = check_canaries(text, pages, source_iocs)
    citations, clauses, gates = check_references(text)
    changes = check_scope()
    print(f"PASS: P04 primary: 13 pages authenticated; {primary} inventory rows; {reconciled} secondary rows reconciled; {followups} risk-ordered follow-ups.")
    print(f"PASS: P04 source: sha256={PDF_DIGEST}; supplied text matches offline PDF extraction.")
    print("P04 primary statuses: " + "; ".join(f"{key}={primary_statuses[key]}" for key in sorted(PRIMARY_STATUSES)))
    print(f"PASS: P04 archive: {rows} SECONDARY-SOURCE rows; {tasks} risk-ordered tasks; no unresolved follow-ups.")
    print("P04 archive statuses: " + "; ".join(f"{key}={statuses[key]}" for key in sorted(STATUSES)))
    print(f"PASS: P04 references: {citations} file/line spans checked (external archive spans not reread); {clauses} invariant IDs; {gates} CI gate labels resolve.")
    print(f"PASS: P04 verifier: {canaries} hostile document canaries rejected.")
    print(f"PASS: P04 worktree scope: {changes} changed paths, all under docs/evidence/; git diff --check clean.")
    print("LIMIT: Supplied-source/document integrity only; no deployed-control, lab or release conformance claim.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        print(f"FAIL: P04 document verification: {error}", file=sys.stderr)
        raise SystemExit(1) from error
