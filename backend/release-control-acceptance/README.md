# ADR-007 Amendment 4 acceptance material

Only the owner-run signing ceremony creates ADR-007-AMENDMENT-4.receipt and
ADR-007-AMENDMENT-4.receipt.sig in this directory. Agents never sign or create
placeholder receipts. The runtime verifies the exact amendment digest and the
registered owner's SSH signature; absence or invalid material keeps every
non-practice release-control runtime refusing.

Vercel includes this directory beside release-root and the operation catalogue.
The self-hosted image copies it root-owned beside the protected boot inputs.
Shipping this README does not constitute acceptance or activation.

Owner commands, from the repository root:

    python3 scripts/sign-adr007-amendment-4.py show
    python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers <absolute path to the owner's allowed-signers file>

The receipt accepts only the amendment text. A new v2 boot policy and its
root-signed installation receipt, artifact/profile manifests and every WIDEN
receipt remain separate owner acts.
