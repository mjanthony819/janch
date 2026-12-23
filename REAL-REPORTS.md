# Janch on real reports

Every other number in this repository comes from reports written for testing. This is the first
measurement on reports Janch did not write: **30 specimen reports that laboratories publish on
their own websites, 465 result rows, read with the same PDF reader and the same five agents the
page uses.**

**First run: 389 of the 465 rows were read (83.7%). Of the rows it showed, 73 had at least one
field read wrong, 28 sat on the wrong side of the printed range, and 86 were not results at all.
After fixing the two cheapest causes: 417 of 465 (89.7%), 35 rows with a field wrong, 1 on the wrong
side. After the third: 437 of 465 (94.0%), same 35 and 1. All three numbers are below.**

Measured 24 December 2026. The run, the hand-checked rows and the scoring script are in
[eval/real-reports](eval/real-reports). Nothing in the code was changed before the numbers were
recorded.

## The method

1. **Collected.** 30 specimen or sample reports published publicly by 13 laboratories: Apollo
   Health & Lifestyle (NRL Hyderabad), Dr Lal PathLabs, LabCorp, Quest Diagnostics, Access Medical
   Laboratories, HOD Care, Cleveland Clinic, Thyrocare, LabSmart, DrLably, Gorev, Pathofast and an
   annotated teaching report from testing.com. Each file's source URL is in
   [reports.json](eval/real-reports/reports.json). All of them carry a dummy patient.
2. **Read them the way the page does.** Each PDF goes through `pdfToText` in
   [src/ui/pdf.js](src/ui/pdf.js): pdf.js 6.5.438, the same version the page loads, with the same
   `toLines` that puts text pieces back on their line and spaces columns. The text then goes into
   `run()` from [src/core/orchestrator.js](src/core/orchestrator.js), the same call `app.html`
   makes. No re-implementation, no model, no network lookups.
3. **Hand-checked every row against the printed page.** For each report the rows the paper prints
   were written out by hand into [gold.json](eval/real-reports/gold.json): test name, result, unit
   and range exactly as printed. Pages were opened and looked at wherever the text layer looked
   suspicious. Nothing was scored from Janch's own output.
4. **Scored.** [run.mjs](eval/real-reports/run.mjs) matches each hand-checked row to the rows Janch
   produced and counts the four things below.

To reproduce:

```
npm i pdfjs-dist@6.5.438
node eval/real-reports/run.mjs --detail   # downloads the PDFs once, then runs and scores them
```

The full output of the run recorded here is in [results.txt](eval/real-reports/results.txt).

## What the counts mean

- **Rows printed**: a line that prints a test name together with a result for it: a number, or a
  word such as Negative, Not Detected or Absent. Patient details, method lines, headings,
  interpretation paragraphs and comment tables are not rows. Rows that print a result with no
  range still count.
- **Read**: Janch produced a result for that row. The test name was matched loosely (case,
  punctuation and spacing ignored), because a row read with the wrong name is still a row read.
- **Field read wrong**: the row was read but the value, the unit or the range does not match what
  the report prints. Reading a neighbouring column, taking the previous result as the range, or
  turning `POSITIVE (TRACE)` into `POSITIVE` all land here.
- **Wrong side of the range**: where both the report and Janch print a range and the value can be
  placed against it, the two disagree about whether the value is below, inside or above. Rows with
  no range, a text result, or a value that cannot be placed are not counted either way: 327 rows
  could be compared.
- **Not a result**: a row Janch showed that is not a result on that report: a line from a comment
  table of reference ranges, a footnote, an address, a stage table.

## The 30 reports

| Report | Laboratory | Rows | Read | Missed | Field errors | Wrong side | Not results |
|---|---|---|---|---|---|---|---|
| accessmedlab | Access Medical Laboratories | 44 | 43 | 1 | 0 | 0 | 8 |
| apollo-cbc | Apollo Health & Lifestyle (NRL Hyderabad) | 21 | 21 | 0 | 1 | 1 | 0 |
| apollo-electrolytes | Apollo Health & Lifestyle (NRL Hyderabad) | 3 | 3 | 0 | 0 | 0 | 0 |
| apollo-glucose-f | Apollo Health & Lifestyle (NRL Hyderabad) | 1 | 1 | 0 | 0 | 0 | 2 |
| apollo-hba1c | Apollo Health & Lifestyle (NRL Hyderabad) | 2 | 2 | 0 | 0 | 0 | 8 |
| apollo-lipid | Apollo Health & Lifestyle (NRL Hyderabad) | 8 | 8 | 0 | 0 | 0 | 8 |
| apollo-thyroid-total | Apollo Health & Lifestyle (NRL Hyderabad) | 3 | 3 | 0 | 0 | 0 | 0 |
| apollo-tsh | Apollo Health & Lifestyle (NRL Hyderabad) | 1 | 1 | 0 | 0 | 0 | 0 |
| apollo-urine | Apollo Health & Lifestyle (NRL Hyderabad) | 17 | 14 | 3 | 7 | 0 | 0 |
| ccpmd-healthy-male | Cleveland Clinic (CCPMD) sample report | 36 | 35 | 1 | 12 | 0 | 26 |
| lpl-G125 | Dr Lal PathLabs | 1 | 0 | 1 | 0 | 0 | 0 |
| lpl-H102 | Dr Lal PathLabs | 1 | 1 | 0 | 0 | 0 | 0 |
| lpl-H206 | Dr Lal PathLabs | 2 | 0 | 2 | 0 | 0 | 0 |
| lpl-H254 | Dr Lal PathLabs | 7 | 5 | 2 | 1 | 0 | 0 |
| lpl-N031 | Dr Lal PathLabs | 1 | 0 | 1 | 0 | 0 | 0 |
| lpl-N041 | Dr Lal PathLabs | 3 | 2 | 1 | 0 | 0 | 0 |
| lpl-N133 | Dr Lal PathLabs | 1 | 1 | 0 | 0 | 0 | 0 |
| lpl-S045 | Dr Lal PathLabs | 1 | 1 | 0 | 0 | 0 | 1 |
| lpl-WM17S | Dr Lal PathLabs | 56 | 32 | 24 | 4 | 0 | 7 |
| lpl-Z005 | Dr Lal PathLabs | 11 | 11 | 0 | 0 | 0 | 0 |
| lpl-Z007 | Dr Lal PathLabs | 15 | 14 | 1 | 0 | 0 | 1 |
| hod-care | HOD Care | 59 | 57 | 2 | 3 | 0 | 5 |
| labcorp-096206 | LabCorp | 2 | 2 | 0 | 2 | 0 | 0 |
| labcorp-164897 | LabCorp | 2 | 0 | 2 | 0 | 0 | 0 |
| labsmartlis | LabSmart LIS sample | 59 | 52 | 7 | 6 | 0 | 4 |
| quest-drpws | Quest Diagnostics | 8 | 8 | 0 | 0 | 0 | 2 |
| quest-accesa-bariatric | Quest Diagnostics (via Accesa Labs) | 69 | 42 | 27 | 52 | 27 | 14 |
| thyrocare-kft | Thyrocare | 8 | 8 | 0 | 1 | 0 | 0 |
| thyrocare-thyroid | Thyrocare | 3 | 3 | 0 | 0 | 0 | 0 |
| testing-com-cbc | testing.com annotated sample report | 20 | 19 | 1 | 0 | 0 | 0 |
| **All 30** | | **465** | **389** | **76** | **73** | **28** | **86** |

Fifteen of the 30 reports had every row read. Seven came out with nothing wrong at all: no missed
row, no field read wrong, no wrong side and no invented row.

"Field errors" counts each wrong value, unit and range separately, so a row with a wrong value and a
wrong range counts twice; 73 rows had at least one.

## The second run, after two fixes

Two of the faults below were fixed on 24 December, and nothing else was touched. The same 30
reports went through again against the same hand-checked rows.

| | First run | After two fixes | After three |
|---|---|---|---|
| Rows read | 389/465 (83.7%) | 417/465 (89.7%) | **437/465 (94.0%)** |
| Rows missed | 76 | 48 | **28** |
| Rows with a field read wrong | 73 | 35 | **35** |
| Wrong value / unit / range | 41 / 28 / 20 | 3 / 25 / 12 | **3 / 25 / 12** |
| On the wrong side of the range | 28 of 327 | 1 of 355 | **1 of 375** |
| Rows shown that are not results | 86 | 88 | **88** |

What was changed:

- **The prose section now ends at the next results table.** A line that reads as a column heading
  ("Test Name Results Units Bio. Ref. Interval") clears the "this is a written report" state, so the
  rows under it are read again. The heading test needs a short line that does not end like a
  sentence, so "Test results are within normal range." in a written report does not trigger it.
- **A text piece repeated at the same spot is kept once.** Some PDFs hand pdf.js the same string
  twice at the same x and y; `toLines` in [src/ui/pdf.js](src/ui/pdf.js) now skips the second copy,
  so a value of 138 no longer arrives as `138138`. Single characters are left alone, because two
  digits such as "44" can sit a fraction of a point apart and are two real characters.

What that did, report by report: the Quest bariatric panel went from 42 of 69 rows to 65 of 69, and
from 27 wrong-side rows to 1. The LabSmart report went from 52 to 54. The seven-page Dr Lal report
went from 32 to 35.

### The third run: the finding cap

The run used to keep at most 80 findings per report, and every line of a written section counts as
a finding, so a long report could be cut off before its later tables were reached. The limit now
grows with the number of results tables in the document, 60 more findings per table after the
first, up to a hard ceiling of 400. A one-page report still gets 80.

On the same 30 reports and the same hand-checked rows that gives **437 of 465 rows read (94.0%)**,
28 missed, 35 rows with a field wrong and 1 on the wrong side. The seven-page Dr Lal report went
from 35 of 56 rows to 55 of 56. The count of rows that are not results did not move: 88 before and
88 after, so the extra room did not let comment tables in. The output is in
[results-after-cap.txt](eval/real-reports/results-after-cap.txt).

What is left in the 28 misses: rows that print a result with no range beside them (most of the
rest), the PDF whose text layer is broken, and one scanned file.

The output of the second run is in [results-after-fixes.txt](eval/real-reports/results-after-fixes.txt).
The first run's output stays in [results.txt](eval/real-reports/results.txt).

## What broke, in order of how much it cost

1. **A narrative heading in the middle of a report turns the rest of it into prose.** The reader
   treats "Interpretation", "Impression" and "Findings" as the start of a written report, and never
   goes back to reading tables after them. On a seven-page Dr Lal PathLabs report that lost the
   whole blood count: 24 rows. On a nine-page LabSmart report it lost the thyroid function test:
   7 rows. Together, 31 of the 76 missed rows.
2. **Some PDFs give every number to a text reader twice.** On the Quest Diagnostics bariatric panel
   the page prints 138; the PDF's text layer says `138138`. Janch read the doubled number, so 33
   values are wrong and 27 land on the wrong side of their range, out of the 28 wrong-side rows in
   the whole set. A person looking at the page sees the right number, so this is a fault in the PDF
   reader, not in the extractor.
3. **Reference tables printed in the comments are read as results.** The Apollo HbA1c report lists
   the ADA cut-offs (Non-Diabetic <5.7, Prediabetes 5.7-6.4, ...). Janch showed eight of them as
   the patient's own results. The Apollo lipid report's risk table gave eight more, and the
   Cleveland Clinic report's guidance pages gave 26. Most of the 86 invented rows come from here.
4. **A row with no printed range is usually missed.** 62 of the 465 rows print a result with no
   range beside it (ratios, calculated indices, an eAG). 23 of those were missed.
5. **A PDF whose text layer is broken reads as nothing.** The Dr Lal PathLabs blood group report
   extracts as spaced-out letters with the numbers dropped; the page renders perfectly. Janch read
   0 of its 2 rows. A scanned PDF with no text layer at all fails earlier, with a message saying so.
6. **Qualitative results and unusual ranges are read roughly.** `POSITIVE (TRACE)` became
   `POSITIVE` with the range `TRACE`; `<1-2` became `<1`; a two-line row name lost its second half.

## What this does not measure

- **No real patient reports.** These are specimen reports published by laboratories, with dummy
  patients. They are real layouts, but they are chosen to look clean.
- **No photographs.** Every file here is a digital PDF with a text layer. The phone camera path,
  and scanned paper, are not measured at all.
- **Not interpretation quality.** Only whether the rows were read correctly. Whether the sentences
  built on them are any good is what the made-up sentence sets test.
- **No clinician reviewed any of it.**
- **30 reports is a small sample**, and the reports a laboratory chooses to publish are not a
  random sample of what its analysers print.

## Files that are not in the 30

- Five LabCorp sample PDFs (`003434`, `005009`, `070032`, `164055`, `188065`) each contain two
  specimen blocks for two different patients. Janch refuses a text that prints two patients'
  details, which is the right answer for those files, so they are not in the row count.
- One LabCorp PDF (`180025`) is a scan with no text layer. The page says so and asks for the text
  to be pasted instead.
