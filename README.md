# NatuHight BIG Team Check-in

A lightweight, QR-based **check-in / check-out system** for festival volunteers, built for
**NatuHight (Natural High Healing Festival) 2026**. Volunteers scan a printed QR code, find
their name, and tap once — the system records their arrival (or departure) with the exact time
and meal window, and gives the kitchen a live count of who is present.

No native app, no server to maintain, no cost: a static web page on Vercel talking to a
Google Apps Script backend over a Google Sheet.

---

## Why

The volunteer team ("BIG team") peaks at ~270 people over a multi-day festival. Attendance was
tracked by hand on printed sheets and copied into a spreadsheet at the end of each day — slow,
error-prone, and never live. This project replaces that with a self-service check-in that updates
in real time, so the kitchen knows how many to cook for and coordinators can confirm the whole
team has arrived — by name and team, not just numbers.

## Features

- **One QR, self-service.** A single A4 QR opens the page on each volunteer's own phone.
- **Smart check-in / check-out.** The page knows each person's current state for the day and
  shows only the relevant action: *Check in* if they are out, *Check out* if they are in.
  Re-entries are supported, double check-ins are blocked.
- **Automatic meal tagging.** Each entry is tagged *lunch* or *dinner* from the scan time
  (configurable cutoff), so no one has to choose.
- **Live summary.** Currently present, lunch/dinner arrivals and a per-day history update the
  moment anyone checks in.
- **Name + team, privacy-first.** The roster is synced from a source sheet using **names and
  roles only** — emails and phone numbers are never read, stored, or published.
- **Bilingual UI.** Finnish (primary) + English.
- **Offline-tolerant.** A service worker caches the page and queues check-ins when the network drops.

## Architecture

```
[ A4 QR code ]
      │  scan (own phone)
      ▼
[ Web app · Vercel ]  ── JSONP ──▶  [ Google Apps Script Web App ]
  static HTML/CSS/JS                   doGet / doPost
  typeahead · smart toggle                  │
  offline cache                             ▼
                                   [ Google Sheet ]
                                   Roster · Checkins · Summary
                                          ▲
                                          │ read-only sync (names + roles only)
                                   [ Source roster sheet ]
```

Apps Script does not allow cross-origin `fetch`, so the frontend talks to it via **JSONP**
(`<script>` injection) — a deliberate design choice documented in the code.

## Tech stack

- **Frontend:** vanilla HTML/CSS/JS, no framework, single file. Service worker (PWA-style offline).
- **Backend:** Google Apps Script (JavaScript) as a lightweight API over Google Sheets.
- **Hosting:** Vercel (static), free tier.
- **Tooling:** a self-contained QR-poster generator (`tools/qr-poster.html`).

## Project structure

```
.
├── web/                 # Frontend deployed to Vercel
│   ├── index.html       #   check-in / check-out app (single file)
│   └── sw.js            #   service worker (offline cache)
├── apps-script/
│   └── Code.gs          # Google Apps Script backend (the API)
├── tools/
│   └── qr-poster.html   # generates the printable A4 QR poster
├── data/
│   └── roster.example.csv   # dummy roster (real data is git-ignored)
└── docs/
    ├── ARCHITECTURE.md  # design decisions & data model
    ├── SETUP.md         # step-by-step deployment guide
    └── PRIVACY.md       # data-protection approach
```

## Getting started

See **[docs/SETUP.md](docs/SETUP.md)** for the full deployment guide (Google Sheet + Apps Script
+ Vercel + QR). In short: create the sheet, paste `Code.gs`, deploy as a Web App, paste the
`/exec` URL into `web/index.html`, deploy `web/` to Vercel, generate the QR.

## Privacy & data protection

Volunteer personal data is treated as confidential. The system reads **only names and roles**;
emails and phone numbers are never accessed. Real rosters are **never committed** (see
`.gitignore`). Details in **[docs/PRIVACY.md](docs/PRIVACY.md)**.

## Status

Working end-to-end (roster sync, smart check-in/check-out, live summary, deployed on Vercel).
Active development — integrating the arrivals view directly into the coordinator's own sheet next.

## Author

**José Noel Marenco** — Software Engineering student, Metropolia University of Applied Sciences.
Built as part of a 2026 summer internship (Work Placement) with NatuHight Festival.

## License

MIT — see [LICENSE](LICENSE).
