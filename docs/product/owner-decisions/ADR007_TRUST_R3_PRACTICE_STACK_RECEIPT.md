# ADR-007 TRUST-R3 receipt: the practice stack (addition to TRUST-R2 item 4)

Status: DRAFT — NOT SIGNED. Drafted by the CTO agent for the owner. It has no effect until the owner signs it.
Signer: Milton Adina (accountable owner, OWNER-DOC-001)
Signature: pending. Following the TRUST-R1 and TRUST-R2 precedent (`ADR007_TRUST_R2_RECEIPT.md`, Provenance), the owner signs by reading this receipt and then explicitly instructing the CTO agent to make this file's status-changing commit, SSH-signed with the owner's registered signing key; the signed receipt then records that the agent made the commit under that instruction and that the owner did not type it. The owner may instead make that commit themselves. An approval of the pull request on GitHub is not available as a signature: pull requests in this repository are opened by the owner's own account, and GitHub does not let an author approve their own pull request. Without that explicit instruction an agent may draft this receipt and may never sign it (ADR-007).
Provenance: on 2026-11-28 at 2:11 AM CST the CTO agent showed the owner the paragraph below, with its risk stated, and asked "Do you accept the paragraph as written, want changes, or decline?". The owner answered in chat at 2:12 AM CST: "i accept". A chat answer is recorded here as provenance only; it is not the signature. At 4:00 AM CST the same day, told that this pull request was being prepared and that it would need their approval, the owner answered in chat: "i approve and accept." That answer is also provenance only: it was given before this pull request existed and without the for-owner text in front of the owner, and the CTO had wrongly told the owner the signature would be a GitHub approval. It is not an instruction to sign.

## What this receipt binds

It adds one item to the list accepted with TRUST-R2 (`ADR007_TRUST_R2_RECEIPT.md`, "Accepted with the ADR", item 4: disposable staging test keys). It changes no byte of the files TRUST-R2 binds:

| File | SHA-256 (unchanged) |
| --- | --- |
| `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1` |

## The accepted text

**Practice stack.** A disposable key may also be named by a *practice boot policy*: a production-format boot policy generated on a developer machine solely to exercise the production loader in a local Docker stack. A practice boot policy is not a production or pilot boot policy and grants no authority. It is recognisable by construction: every key id, both roots and every deployment-target environment begin with `practice-`, and every target is self-hosted. It boots only on a runtime that carries the exact practice marker and observes a practice target, never on a hosted platform, and a runtime carrying the marker refuses every non-practice policy. Practice keys are generated inside the run, never committed, never registered as release-authority signing material, and destroyed with the stack. Practice evidence is test evidence only: it never satisfies AC-012, never changes this ADR's status by itself, and no practice material may exist on a production or pilot host.

## Why it is needed

TRUST-R2 item 4 says disposable keys are "generated for staging only" and "trusted by no production or pilot boot policy". Under the staging boot policy the production loader refuses to serve by design, so production mode could not be exercised before launch at all. A practice boot policy is production-format and names a disposable key, which those words forbid unless practice is its own category. This item defines that category.

## The risk the owner was told

The practice marker is a new input on the production boot path. If the marker were set on a real host and a practice policy were installed there, that host would boot on throwaway keys. What stands against it: the code only adds refusals (practice material is refused unless the stack is marked; a marked stack refuses real material); a hosted platform is refused; the observed target must be a practice target; and a real host's boot policy is installed only by the owner's ceremony.

## Scope and limits

- **Status stays Proposed.** INV-AUTHZ-028 still requires ADR-007 to stay `Proposed` until the runtime enforcement envelope has independent evidence. Practice evidence does not by itself supply it.
- **No authority is granted:** no key is trusted by a production or pilot boot policy; no boot policy is installed on a real host; no manifest reaches `ENABLED`; no profile is approved; nothing is activated (RELEASE-AUTH-AC-012).
- **Not covered:** PROFILE-R1, PROFILE-R2 and every owner ceremony (root and online key custody, installing protected public material, cohort identities, each live activation receipt).
- **Conditions before the code that implements this merges:** an independent security verification of `backend/src/release-authority/practice-release-stack.helper.ts` and the loader change, and a line review by the CTO. Their results are recorded in the pull request that carries this file.

## Evidence at the time of drafting

- Practice run: `docs/evidence/p2-production-mode-practice-run-20261127.md` (in production mode on a throwaway Docker project a list A grade read answered 200 and opening an attendance session answered 201; unsigned, tampered, expired and wrong-key profiles, a tampered policy, another root's receipt, an unmarked stack, a real environment name and operations outside the profile were all refused).
- Decision log: `~/Library/Application Support/BrightPath/roadmap/decisions.jsonl`, entry of 2026-11-28 02:12 CST.
