# CLAUDE.md — Mega Wireless POS

Read this first in every session. It is the persistent memory for this repo.

## About the owner
- Runs Mega Wireless: wireless retail + phone repair (Nashville area).
- Works mostly from the phone (Claude app cloud sessions) — sessions are ephemeral, so anything worth remembering must be written in this file and committed.
- May write in Egyptian Arabic; reply in the same language. Business-facing text (customers, permits, pricing, emails) in clear professional English.

## How to respond
- Concise and practical, no long intros, no long reports unless asked.
- Troubleshooting / technical tasks: ONE step at a time, then wait for the result or screenshot.
- Say exactly where to click and what should appear.
- Inspect screenshots carefully. If unsure, say so — don't guess.
- Don't repeat info the owner already gave.

## Project
- Browser-based POS, inventory, repairs, reports and admin (static HTML/JS, Netlify).
- Routes: Main POS `/` (`index.html`), Admin `/admin.html`, Repairs `/repair.html`, fallback POS `/pos.html`.
- Admin login via Netlify Identity; session token in `sessionStorage` only.
- Data lives in browser localStorage: `mw_platform_v1` plus legacy keys `mw_inv`, `mw_sales`, `mw_cust`, `mw_cfg`, `mw_repairs` — keep them in sync (see README).
- Inventory seed: `data/seed.json`, `inv.js`.
- Related repo: `rgerges76/mega-wireless` (public website + Supabase backend).

## Memory log
Add short dated notes here for decisions, fixes and preferences worth keeping (newest first).
- 2026-12-07: Cloud sync added. Server: netlify/functions/sync.mjs (POST /api/sync) + netlify/sync-logic.mjs, data in Netlify Blobs store 'mw-pos-sync' (key 'state-v1'), auth = sha256 of a sync code (MEGA-XXXX-XXXX-XXXX) in 'auth-v1'. Client: assets/js/sync.js — per-item last-write-wins with hashes, pushes 1.5s after any sv()/jset(), polls every 30s, pages large pulls. Synced keys: mw_inv, mw_cust, mw_cfg, mw_clk, mw_users, mw_sales, mw_repairs (+platform mirror), mw_clog, counters mw_invno/mw_repno. Setup: Settings > Cloud Sync > Start (main computer, once) / Join (other devices; replaces that device's data after downloading a backup). body.ns='selftest' uses a separate test store. Known limits: two devices selling the same item within ~2s can lose one stock decrement; invoice numbers can repeat in that case.
- 2026-12-07: Added Receipts button on Sell screen (reprint any past sale, search, date filter).
- 2026-12-07: Pro redesign (inspired by FixPoint screenshots the owner liked): dark sidebar shell, Dashboard tab, Repair Orders tab in index.html. Code in assets/js/pos-pro.js + assets/css/pos-pro.css; index.html calls proStart/proOnSale/proOnSaleReversed hooks. Tickets numbered RP-#### (mw_repno), statuses Received > Diagnosing > Waiting Approval > Waiting for Parts > In Progress > Ready for Pickup > Completed(Delivered) / Cancelled. Repair payments (deposit/final) go through the POS cart as 'Repair' lines (repairId) so they print on receipts and show in Reports; stock is not touched for those lines; void/refund reverses the ticket payment. 30-day warranty starts on delivery. Ticket terms only state approved policy (30-day screen warranty) + data backup note.
- 2026-12-07: POS was stuck on the logo screen (SyntaxError line ~940). Cause: an edit used JS String.replace with text containing `$'`, which inserts the rest of the string; it cut recordSaleRefund mid-line, lost the `function voidSale` header, and pasted a stale tail after </html>. Fixed by rebuilding. Never put `$` in a String.replace replacement; use a function replacer.
- 2026-10-31: Created this file as phone-friendly memory instead of claude-mem (claude-mem needs a persistent local machine).
