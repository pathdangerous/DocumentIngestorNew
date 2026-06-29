---
name: secure downloader SSRF + content validation
description: Non-obvious failure modes when building a server-side URL downloader; what a naive implementation misses.
---

# Secure server-side downloader: what naive checks miss

A server-side "fetch this URL and save it" feature (SSRF-exposed) needs two layers
that an obvious implementation forgets. Both were caught only in code review, not by
the happy-path e2e tests.

## 1. IP filtering must be range-based, not prefix/regex-based
**Rule:** Resolve the host, then allow ONLY ordinary public unicast. Use `ipaddr.js`:
parse the address, if it's IPv6 call `isIPv4MappedAddress()` and convert with
`toIPv4Address()` first, then reject when `addr.range() !== "unicast"`.
**Why:** Hand-rolled IPv6 checks that only match the dotted-quad mapped form
(`::ffff:127.0.0.1`) miss the hex form `::ffff:7f00:1` (also 127.0.0.1), leaving a
localhost SSRF bypass. Range-based allow-listing also covers CGNAT/link-local/reserved
without enumerating every prefix.
**How to apply:** Any feature that fetches a user-supplied URL/host server-side.

## 2. File-type enforcement needs magic bytes, not just extension/Content-Type
**Rule:** Confirm the downloaded bytes actually match the claimed document type
(e.g. `%PDF-`, ZIP `PK\x03\x04` for OOXML, OLE `D0CF11E0...` for legacy office,
text-with-no-NUL-and-no-leading-`<` for CSV). Reject `text/html`/xml content types
outright, and reject anything not on the allowlist before writing to disk.
**Why:** Inferring type from URL extension or a forged Content-Type lets an HTML
error page be saved as `something.pdf`. The allowlist + magic-signature check is the
only thing that actually restricts to real documents.
**How to apply:** Any downloader that claims to restrict to specific file types.

## Residual known gap
DNS TOCTOU: the host is validated then re-resolved by `fetch` on the final hop, so a
rebinding DNS could differ between check and connect. Redirects ARE re-validated each
hop. Full mitigation needs pinning the connection to the approved IP — not done.
