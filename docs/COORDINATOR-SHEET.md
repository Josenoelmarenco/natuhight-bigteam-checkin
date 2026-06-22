# Formula for Miranda's sheet (new "Arrivals" tab)

Goal: in a new tab of **your own** sheet, show — next to each volunteer — their **arrival**
and **departure** date+time, pulled automatically from the check-in sheet. Matching is by
**name** (the check-in system doesn't store emails).

Check-in sheet ID: `YOUR_CHECKIN_SHEET_ID`
Source columns (tab `Checkins`): A=Timestamp · B=Name · C=Date · D=Meal · E=Event(in/out)

## Setup (once)
1. In your sheet, add a new tab, e.g. **"Arrivals"**.
2. In column **A**, put the volunteer names (you can paste them, or reference your roster).
   Make sure the names are spelled exactly as in the check-in list.
3. Put these headers in **B1** and **C1**: `Arrival` and `Departure`.
4. In **B2** paste the Arrival formula, in **C2** the Departure formula, then drag both down.
5. The first time, Google asks you to **Allow access** (IMPORTRANGE) — click Allow once.

## Arrival (first check-in) — cell B2
```
=IFERROR(INDEX(QUERY(IMPORTRANGE("YOUR_CHECKIN_SHEET_ID","Checkins!A2:E"),"select Col1 where Col2 = '"&$A2&"' and Col5 = 'in' order by Col1 asc limit 1",0),1,1),"")
```

## Departure (latest check-out) — cell C2
```
=IFERROR(INDEX(QUERY(IMPORTRANGE("YOUR_CHECKIN_SHEET_ID","Checkins!A2:E"),"select Col1 where Col2 = '"&$A2&"' and Col5 = 'out' order by Col1 desc limit 1",0),1,1),"")
```

## Notes
- It updates automatically as people check in/out (a minute or two of delay is normal).
- Your other tabs are untouched — this only reads, it never writes to your matrix.
- A few volunteers share the exact same name; for those the formula can't tell them apart,
  so we'd confirm those by hand (they're a small number).
- If your locale uses `;` instead of `,` as the argument separator, replace the commas
  between function arguments with `;` (the text inside the QUERY stays the same).
