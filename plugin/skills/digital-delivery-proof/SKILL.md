---
name: digital-delivery-proof
description: Audit a public digital offer page and its advertised files before sharing a download, course resource, template, or other creator product. Use when checking link health, file type, expected checksums, or making a portable LoaF, PNGSpeak, or gptgif receipt.
---

# Digital Delivery Proof

Use the MCP tools to inspect public offer pages and the files the user explicitly names.

1. Start with `inspect_public_offer_page` to learn the page title and candidate links.
2. For a low-cost first pass, use `preview_one_download_delivery` with one exact file URL and, if the user has it, its expected SHA-256.
3. Use `inspect_public_download_file` to fingerprint a single public file when it is not necessary to prove it is linked from a particular offer page.
4. Package a completed audit JSON with `package_delivery_report_as_visual_receipt` when a portable binary receipt is useful. Both PNGSpeak and gptgif shards are decoded and checked against the original LoaF text before they are reported as verified; larger payloads may not fit gptgif. Keep visual shards unchanged and together.

The service reads public HTTPS resources only, checks robots.txt, has strict response limits, and retains no downloaded file. It does not sign into seller accounts, submit forms, place orders, test checkout, or verify that an email arrived. Describe a passing report as link and byte verification, not proof of the entire purchase or delivery process. The free preview checks one file. The paid HTTP receipt endpoint uses x402 on Base. Ask before incurring any payment.
