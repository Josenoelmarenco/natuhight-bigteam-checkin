# Privacy & Data Protection

Volunteer personal data is handled as confidential and in line with the festival's request that
contact details not be disclosed or published.

## Principles
- **Minimal data.** The system reads and stores **only names and roles**. Emails and phone
  numbers in the source sheet are **never** read, copied, or exposed.
- **No personal data in version control.** Real rosters are git-ignored (`data/roster.csv`);
  only a dummy `data/roster.example.csv` is committed. Source-sheet IDs and deployment URLs are
  kept out of the repository (placeholders only).
- **Purpose limitation.** Data collected (name, team, arrival/departure time) is used solely for
  festival attendance and kitchen planning.
- **Access.** The check-in page exposes names only (needed for the roster typeahead), consistent
  with a QR anyone on site can scan.

## If reused
Replace the example roster with your own source sheet ID locally, and keep real data out of the
repository.
