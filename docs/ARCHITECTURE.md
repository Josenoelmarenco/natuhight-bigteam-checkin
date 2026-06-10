# Architecture & Design Decisions

## Goal
Replace manual, end-of-day attendance tracking with a live, self-service check-in/check-out
system for ~270 festival volunteers, usable from any phone via a single printed QR.

## Components
- **Frontend (`web/index.html`)** — a single static page. Loads the roster, offers a name
  typeahead, queries each person's state, and shows the correct action (check in / out).
- **Backend (`apps-script/Code.gs`)** — Google Apps Script Web App exposing a tiny API over a
  Google Sheet. Handles roster reads, status queries and check-in/out writes.
- **Storage** — a Google Sheet with three tabs: `Roster`, `Checkins`, `Summary`.

## Key design decisions

### 1. Google Apps Script + Sheets as the backend
Zero hosting cost and zero server maintenance, and the coordinator can read the data in a tool
she already knows (Google Sheets). Good enough for the load (~270 people × a few events/day).

### 2. JSONP instead of fetch
Apps Script Web Apps do not return CORS headers, so cross-origin `fetch()` from the browser is
blocked. The frontend therefore calls the backend via **JSONP** (`<script>` injection with a
`callback` parameter). The backend returns `callback({...})` when a callback is present.

### 3. Smart, stateful check-in/check-out
On each scan the frontend asks the backend for the person's **last event today**:
- no event → show **Check in**
- last event `in` → show **Check out**
- last event `out` → show **Check in** (re-entry allowed)

The backend also enforces this (won't check someone in twice, or out when not in).

### 4. Meal window derived from time
`lunch` before the configurable cutoff (16:00), `dinner` after — no manual choice by the user.

### 5. Privacy-first roster sync
The roster is synced from a source sheet reading **only name + role**. Emails/phones are never
read. Section headers, unassigned slots and duplicate names are filtered/disambiguated.

### 6. Language-proof summary
The summary is written as **values** (not locale-sensitive formulas), recomputed on every
check-in. It shows currently-present and arrivals per meal.

## Data model (`Checkins` tab)
| Timestamp | Name | Date | Meal | Event | Source | DeviceId |
|-----------|------|------|------|-------|--------|----------|
| 2026-06-10 09:06:05 | Alex Example | 2026-06-10 | lunch | in | qr | d-xxxx |

`Date` cells can come back from Sheets as `Date` objects; the code normalizes them on read.
