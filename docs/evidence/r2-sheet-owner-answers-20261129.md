# PROFILE-R2 sheet: owner answers and delegated decisions — 2026-11-29

Documents only. Nothing signed; the receipt stays DRAFT — NOT SIGNED. Owner answers 1–4 are provenance; 14, 15, 17 are platform defaults decided by the CTO under the owner's delegation; 27 stays at its restrictive default. Commands run in this session and their output follow.

```
$ grep -cF "APPLIES to all four (Recommended)" sheet
4
$ grep -cF "OWNER ANSWER (provenance, not a signature): APPLIES" sheet
4
$ grep -cF "DECIDED AS PLATFORM DEFAULT (CTO under the owner's delegation; provenance above)" sheet
3
$ grep -cF "we are not deffering anything! also, stop insisting on things i already told you! i said its not easy to get the first school untill this platform fully works!!" sheet
1
$ grep -cF "for 'ADR answers' i will go with your recommendations" sheet
1
$ grep -cF "this is a storage choice that changes nothing a school or learner may do; it invents no date and no retention period" sheet
2
$ grep -nF (source quotes)
713:**Decisi
331:**Decisi
335:**Revers
116:- Duplic
$ grep -c "DRAFT — NOT SIGNED" receipt
2
$ python3 docs/evidence/r2-sheet-row50-addendum-20261129-check.py
ANSWER_SHEET_COUNTS questions=27 recommendations=19 provenance=4 platform_defaults=3 owner_only_open=1
QUOTE_CHECK checked=72 mismatches=0
RECEIPT_CHECK DRAFT—NOT SIGNED; section8 names 25,26,27; sheet digest 70bade7cf46232df1f99e22fe2e42866cfc3bc7f36c18360bdd6505fcf1320fe MATCH
ADDENDUM_CHECK OK
```
