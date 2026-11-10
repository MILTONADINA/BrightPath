# Runbook: Revoke a document download (recall limit)

Feature 52 (FR-012, FR-013, SC-005). Applies to stored documents served through
`GET /documents/:id/download`.

## Statement to give staff and recipients

Once downloaded, this file cannot be recalled. Access can be removed so nobody new can download it.

Revocation does not recall a download that already happened. A direct download
link works only until its expiry (one hour today); access removal stops new
links but cannot shorten a link already issued.

## What the system does

- A new download link is minted only after the current role check and the
  access log write. Each link lasts `DIRECT_DOCUMENT_CAPABILITY_TTL_SECONDS`
  (3600 seconds) and is one-purpose (`DOCUMENT_DOWNLOAD`).
- Renewal and new issuance are denied once access is revoked or unconfirmed
  (`documentRenewalDecision`).
- A proxy read stops at its next declared request, range or chunk boundary
  once revoked (`proxyBoundaryDecision`). No proxy route exists for documents
  in release 1 yet.

## Do not

- Do not say that a file already downloaded, printed, copied or shared can be
  recalled, removed from the recipient's device, or unseen.
- Do not promise instant remote recall of a link that was already issued.
- Do not forward document files through support channels.

## Incident record

Record reference ids only (document id, action and outcome). State that
delivered bytes are not recalled.
