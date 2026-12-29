# Saving: what has been verified, and what has not

**Status: verified up to the sign-in boundary. Nothing past sign-in has been tested end to end.**

This note exists so nobody later describes saving as "tested". The parts below were checked on the live site on 2026-12-24 with made-up reports only. The parts under "Not verified" were never exercised, because that needs a real Google sign-in as the project owner, which has not been agreed.

## Verified

Checked on https://mjanthony819.github.io/janch/app.html with made-up reports.

- **The explanation renders.** A made-up report goes in, the values come out with their ranges, a high/normal/low mark and one plain sentence each.
- **The count of results that will not be saved is correct.** A made-up report with one test that is not in the reference shows exactly `1 result is for a test Janch does not know, so it will not be saved.` This matches `savable()` in [src/cloud/savable.js](src/cloud/savable.js) and the case in [tests/save.test.js](tests/save.test.js) ("only tests in the reference are saved, and the rest are counted").
- **Nothing is stored before sign-in.** Pressing **Save this explanation** opens the preview of what would be stored; no write happens until a Google sign-in finishes. The page also loads nothing from Google until Save or Saved items is opened, which [tests/save.test.js](tests/save.test.js) checks for the page scripts and page HTML.
- **What is in the preview is the right shape.** Headline, cards and questions only, which is the shape `firestore.rules` accepts. The test "what is saved holds no patient details, report heading, comment or quoted line" covers the same payload with the sample reports.

## Not verified

- **Saved explanations are isolated between people.** [firestore.rules](firestore.rules) allows a signed-in Google user to read, create and delete only documents under `/users/{uid}/saved/`, in one fixed shape. That rule has never been exercised with two real accounts. No test in `tests/` runs against Firestore; those tests check what is sent, not who can read it.
- **Reading a saved explanation back.** Save, then open Saved and see the item.
- **Deleting.** Delete one item and "delete everything", then reload and confirm it stays gone.
- **The saved page in a fresh tab.** `saved.html` should ask for sign-in and show nothing until then.
- **The preview matching what is stored.** Whether the stored document is byte-for-byte what the preview showed is unconfirmed, since nothing was ever stored.

Until these are done, the public claim stays: **"verified up to the sign-in boundary"**.

## The test that would settle it: two identities

Two Google accounts used only for this, each in its own browser profile, so the two sessions never mix.

1. **Account A:** sign in, open the app, load a made-up report, save the explanation, open Saved, confirm the item is there. Reload; confirm it is still there. Delete it; reload; confirm it is gone.
2. **Fresh tab, signed out:** open `saved.html`. Confirm it asks for sign-in and lists nothing.
3. **Account B:** sign in, open Saved. Confirm A's item is not listed. Then, from the browser console with B's session, try to read one of A's documents by its full path and try to create a document inside A's path. Both must be refused (`permission-denied`).
4. **Account A again:** confirm B's save is not visible, and that the item A deleted is still gone.
5. Record the date, browser and result here, and change the status line at the top if it passes.

No patient data is involved: use the made-up reports in `samples/` throughout.
