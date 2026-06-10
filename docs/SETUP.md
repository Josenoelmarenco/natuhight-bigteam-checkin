# Setup & Deployment

## 1. Google Sheet + backend
1. Create a new Google Sheet.
2. **Extensions → Apps Script**, paste the contents of `apps-script/Code.gs`.
3. Set `SOURCE_ID` to the ID of your source roster sheet.
4. Run `setup` once (creates the `Roster`, `Checkins`, `Summary` tabs).
5. Run `syncRosterFromSource` to load the roster (names + roles only).

## 2. Publish the backend
1. **Deploy → New deployment → Web app.**
2. *Execute as:* Me · *Who has access:* Anyone.
3. Copy the resulting `/exec` URL.

## 3. Frontend
1. Paste the `/exec` URL into `web/index.html` (`CONFIG.endpoint`).
2. Deploy the `web/` folder to Vercel (`vercel --prod`) or any static host.

## 4. QR poster
Open `tools/qr-poster.html`, paste the deployed URL, generate, and print/laminate the A4.

## Notes
- Re-deploy the Apps Script (**Manage deployments → edit → New version**) after backend changes;
  the `/exec` URL stays the same.
- Never run `setup` after go-live — it clears the sheets.
