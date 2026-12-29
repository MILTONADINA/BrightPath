# Gate [11]: the assertion-free blindness floor, 2075 to 150 (owner decision, 2026-12-22 11:14 CST)

## The decision (the owner's words)

"Decision on gate [11], the assertion-free floor: approved. MIN_BLOCKS may go from 2075 to 150. This covers that one number only.
1. The baseline stays at 175 and may only shrink. No other floor, baseline or check changes.
2. After the change, show that the detector still catches a planted assertion-free test.
3. Your verifier recorded that about 1,800 retitled or folded tests were not proven equivalent. Before this batch merges, have an independent read-only verifier compare a random 60 of them, old body against new, and state how the 60 were drawn. Each one must still check the same behaviour.
4. Restore any lost protection before the merge. If even one of the 60 lost protection, check the rest of the files that commit touched too.
5. The comparison runs beside the fast checks and the pre-flight, so it only holds the merge itself. Builders keep running.
6. Record the decision and the result of the 60 in the decisions log."

## The change

One line of `scripts/assertion-free-spec-ratchet.sh`: `MIN_BLOCKS=2075` becomes `MIN_BLOCKS=150`, with a dated provenance comment.
`backend/.assertion-free-spec-baseline` is unchanged (175). `scripts/count-assertion-free-specs.py` is byte-identical on dev
4469c7f68e and on the batch head 6224309197. No other floor, baseline or check is touched by this commit.

## Proof that the detector still catches a planted assertion-free test (run on this commit's tree)

| Step | Command | Exit | Last line |
|---|---|---|---|
| At the new floor | `sh scripts/assertion-free-spec-ratchet.sh` | 0 | PASS |
| Detector selftest | `python3 scripts/count-assertion-free-specs.py --selftest` | 0 | PASS: assertion-free detector selftest (3 positive, 2 negative shapes) |
| Planted test `backend/src/common/zz-planted-assertion-free.spec.ts` (a `catch (_) {}` that asserts nothing) | `sh scripts/assertion-free-spec-ratchet.sh` | 1 | FAIL: assertion-free spec blocks INCREASED (175 -> 176). |
| Planted file removed | `sh scripts/assertion-free-spec-ratchet.sh` | 0 | PASS |
| Blindness floor still bites: a floor one above the live count | `python3 scripts/count-assertion-free-specs.py backend/src 800 176` | 1 | FAIL: detector found only 175 assertion-free blocks (floor 176); the pattern may be blind |

## What was removed between dev and this batch (counted with the detector's own pattern on both commits)

| Class of old test (dev 4469c7f68e) | Tests | Blocks |
|---|---|---|
| unchanged: the block is still there | 174 | 175 |
| same title, block replaced | 861 | 863 |
| retitled or folded | 1345 | 1346 |

The three classes add up to the detector's count on dev (2384 blocks); the first class is the detector's count on the batch (175).

## How the 60 were drawn

Population: every test in a backend spec file on dev 4469c7f68e that held at least one assertion-free catch block (the detector pattern of scripts/count-assertion-free-specs.py) and whose title is no longer the title of any test in the same file on the batch head 6224309197 (1345 tests; list in population.json, sha256 of the ordered list 1a2f5262cdea6e84c1231d35d4e079d1ff4a7e6e849606a28eedfd6c9a1dee74). Draw: Python random.Random(seed).sample(population sorted by path, line, title, 60), seed = first 16 hex digits of sha256("BrightPath gate 11 floor decision 2026-12-22 11:14 CST | dev 4469c7f68e | batch 6224309197") = 9800673830862585280. The phrase was fixed before the population was computed; nobody chose or replaced an item.

A further 30 were drawn the same way from the class "same title, block replaced" (seed phrase with the suffix " | same title"),
because the earlier verifier's "about 1,800 not proven equivalent" is larger than the 1,345 tests of the retitled-or-folded class.
The lists are kept outside the repository with the verifiers' results; the result of the comparison is recorded in the owner
decisions log before the merge, and the merge waits for it.
