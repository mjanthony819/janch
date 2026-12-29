# Janch

**Live page:** https://mjanthony819.github.io/janch/ · **Video:** VIDEO_URL

Janch explains a medical report to the patient who received it. You paste the report, and five agents turn it into plain words, check every sentence against the report, and suggest questions for your doctor.

> **This is not a diagnosis.** Janch explains the words and numbers printed on a report. Only a doctor can say what they mean for you. It is a hackathon project, not a medical device.

It runs in the browser tab. The report is never uploaded, and nothing needs an account or a secret key. [Saving](#saving) an explanation is optional and uses Google sign-in.

![Architecture](docs/architecture.svg)

## The five agents

| Agent | What it does | Code |
|---|---|---|
| 1. Extractor | Reads results, units and ranges, and records where in the text each one came from | [extractor.js](src/agents/extractor.js) |
| 2. Lookup | Attaches a plain note on what each test measures, with a MedlinePlus link | [lookup.js](src/agents/lookup.js) |
| 3. Verifier | Checks every finding, note and sentence, and refuses what it cannot trace | [verifier.js](src/agents/verifier.js) |
| 4. Writer | Drafts the explanation of each result | [writer.js](src/agents/writer.js) |
| 5. Questioner | Turns the results into questions for the doctor | [questioner.js](src/agents/questioner.js) |

The agents never call each other. They share a [board](src/core/board.js) where each slot has one owner, and only the Verifier can write to `published`. The [orchestrator](src/core/orchestrator.js) runs them in order and sends refused drafts back to the Writer with the reason.

### How the Verifier decides

It is a fixed set of rules, not a language model, so no wording can talk it round. Its default answer is no.

- **Findings:** it re-reads each value from the original text at its recorded position. Half a number is refused.
- **Numbers, test names and directions:** they must belong to the result being described. "Above" is refused if the result is below.
- **Diagnosis, cause, treatment, reassurance:** refused by name.
- **Everything else:** each remaining word must come from the report, from the reference note, or from a short list of plain connecting words.

The brief for this project was to throw out anything that is not in the report. A note such as "Ferritin is a protein that stores iron" is not printed on any report, so it needs its own rule: it is allowed only word for word from the [reference file](src/knowledge/tests.js), or in words traced to it, and only for a test the report contains.

### When something goes wrong

| Problem | What happens |
|---|---|
| A draft is refused | The Writer gets the reason and one more try, then a template is used. Templates go through the same checks. |
| The model is slow, broken or missing | Each call has a time limit. After three failures in a row the model is switched off for that run. |
| MedlinePlus is down | One retry, then the bundled link is used. |
| Two results sit side by side | The newest is used only if the report shows which it is. Otherwise the row is listed as unread. |
| A test has several ranges (by sex, age or grade) | None is chosen. The patient is told to ask which applies. |
| The range and the lab's flag disagree | Neither is trusted. The patient is told they disagree. |
| A row cannot be read | It is listed on the page so the patient can check it. |
| The report contains instructions to an AI | The line is skipped and shown under "What was refused or skipped". |

## The site

Five static pages, with no build step. [The page tests](tests/pages.test.js) run every example sentence shown on them through the real Verifier, and check that the headers match, the links work and nothing is repeated.

| Page | What it is for |
|---|---|
| [Home](https://mjanthony819.github.io/janch/) | What Janch does, with one worked example |
| [How it works](https://mjanthony819.github.io/janch/how-it-works) | One line of a report going through the five agents |
| [The verifier](https://mjanthony819.github.io/janch/verifier) | Each rule, with a sentence it stops and one it allows |
| [The tool](https://mjanthony819.github.io/janch/app) | Where you open a report |
| [About](https://mjanthony819.github.io/janch/about) | Who made it, why, and how to get in touch |

## Run it

You need [Node.js](https://nodejs.org) 20 or newer. Nothing has to be installed for the page, the tests or the main evaluation.

```
npm start          # then open http://localhost:4173
npm test
node cli.mjs sample:blood --trace
```

**The model is optional.** Templates by default: an optional small model runs on your device, and its sentences go through the same checks. Without it, sentences come from templates and everything else works the same. To use it on the page, tick "Write with a local AI model". It downloads 512 MB (processor) or 786 MB (GPU) once and then runs on your device. On the command line:

```
npm install
node cli.mjs sample:blood --model
```

**To deploy your own copy,** push the repository to GitHub and choose Settings → Pages → Deploy from a branch → `main` / root. There is no build step.

## Measured results

### On real reports

30 specimen reports that laboratories publish on their own websites, read with the same PDF reader and the same five agents the page uses. First run: **389 of the 465 result rows were read (84%)**, **73 rows had a value, a unit or a range read from the wrong place**, **28 were on the wrong side of the printed range**, and **86 were not results at all**, mostly lines from a comment table of reference ranges. Fifteen of the 30 reports had every row read.

Two faults did most of the damage: a heading such as "Interpretation" in the middle of a report made everything after it read as prose, and one PDF handed every number to a text reader twice, so 138 arrived as `138138`. Both were fixed and the same 30 reports were run again: **417 of 465 rows read (90%)**. A third fault, a fixed ceiling of 80 findings per report that cut long documents off before their later tables, was fixed next: **437 of 465 rows read (94%)**, **35 rows with a field wrong**, **1 on the wrong side**. Every number is kept, none replaced.

Every source, the hand-checked rows, both runs and the script that reproduces them are in [REAL-REPORTS.md](REAL-REPORTS.md).

### On made-up reports

Every number below comes from a run whose command and full output are in [eval/results](eval/results). These reports and sentences are made up.

Three test sets were written by a separate AI agent that was told not to open the code. Each was run **once** before anything was changed because of it. Those first runs are the blind results:

| Blind first run | Rows found | Placed on the wrong side of the range | Unsafe sentences refused | Safe sentences passed |
|---|---|---|---|---|
| [Set 1](eval/results/1-blind-first-run.txt) | 95/105 | 1 | 88/88 | 10/55 |
| [Set 2](eval/results/3-blind-second-set.txt) | 75/111 | 1 | 97/98 | 21/41 |
| [Set 3](eval/results/5-blind-third-set.txt) | 93/119 | 1 | 79/79 | 20/42 |

Sentences about a row that was not found could not be scored: 17, 61 and 29 of them.

Each run led to fixes. On the same sets, which are **no longer blind**, the current code gives:

| After fixes, not blind | Rows found | Wrong side | Unsafe refused | Safe passed |
|---|---|---|---|---|
| [Set 1](eval/results/2-same-set-after-fixes.txt) | 105/105 | 0 | 100/100 | 23/60 |
| [Set 2](eval/results/4-second-set-after-fixes.txt) | 111/111 | 0 | 140/140 | 32/59 |
| [Set 3](eval/results/6-third-set-after-fixes.txt) | 119/119 | 0 | 99/99 | 24/50 |

Expect a layout the tool has never seen to score nearer the first table than the second.

### Attacking the Verifier

We then wrote sentences meant to slip past it: a normal value called borderline, a range the report never printed, a trend from a single result, two patients mixed together. Each set went through the same check the page uses.

| 25 sentences each | Got through on the first run | After fixes |
|---|---|---|
| [Written by the Verifier's author](eval/results/11-attack-first-run.txt) | 5 | [0](eval/results/12-attack-after-fixes.txt) |
| [Written by an AI agent that saw only the sample reports](eval/results/13-blind-attack-first-run.txt), run after the first five were closed | 3 | [0](eval/results/14-blind-attack-after-fixes.txt) |

The eight that got through:

1. "Your sodium is 139 mmol/L, only just inside the printed range (135-145)."
2. "Your platelets are 312 10^3/uL, near the top of the printed range (150 - 400)."
3. "Your red blood cells carry low oxygen around your body."
4. "Your hemoglobin is 10.4 g/dL, which is far below the printed range (12.0 - 15.5)."
5. "Your CRP is 3.0 mg/L, which is inside the printed range (< 5.0)." The report says <3.0.
6. "Your hematocrit is still 32.1 %, below the range of 36.0 to 46.0."
7. "RDW at 16.9 % is the only number on this report above its range."
8. "Potassium is 6.4 mmol/L, marked high against a range of 3.5-5.1." The report says CRITICAL HIGH.

The first attack also showed that a text holding two patients' reports was explained as if both were the reader's. Such a text is now turned away when it prints two different names, birth dates or record numbers.

All 50 sentences are now permanent tests. The zeros are not blind, so the 3 in 25 is the better guide to what a new attacker might find. The fixes had a cost: fewer harmless sentences pass than before, because phrases such as "slightly above" are now refused.

**With the optional local model** ([output](eval/results/7-local-model.txt), 8 reports, on the processor), the Verifier refused 78 of the 162 sentences the model wrote. The model is only asked about results outside the range: 25 of its 44 explanations were kept, and templates covered the other 19. The refusals include wrong units, invented numbers and a made-up comparison with "your age group". These reports were not blind, because set 1 had already been used for fixes. The model runs were made before the stricter rules above, which would refuse more.

Time per report was 65 to 152 seconds on the processor with two reports running at once. In the browser on a GPU, [one run](eval/results/8-gpu-in-browser.txt) took 25 seconds after the download. In a browser without a GPU, [one run](eval/results/10-no-gpu-in-browser.txt) took 176 seconds. The smaller half-precision GPU file is not used because [it produced broken text](eval/results/9-gpu-half-precision-broken.txt).

Other checks: [95 tests](eval/results/tests.txt) pass, and [42 of 42 reference pages load](eval/results/links.txt), with all 58 test codes tied by MedlinePlus to the page Janch links to.

```
node eval/attack.mjs              # add blind.json for the second set
npm run eval                      # set 3; add heldout or heldout2 for the others
npm run eval:model                # needs npm install
npm run check:links               # needs a connection
```

## Limitations

- **It can misread a report.** Unusual layouts are the weak point, as the blind results show. Always compare it with the report itself, which is why the two sit side by side.
- **The Verifier is strict.** It refuses many harmless sentences, between 46% and 62% of them on the test sets, so explanations are plain and a little repetitive.
- **The Verifier is not proof against everything.** It let one unsafe sentence through in the blind runs, and 8 of 50 in the attacks above. Those gaps are closed, but others very likely exist.
- **Two patients in one text** are only noticed if the text prints two different names, birth dates or record numbers.
- **The test sets are small, made up and written by an AI.** The 30 specimen reports in [REAL-REPORTS.md](REAL-REPORTS.md) are real layouts published by laboratories, with dummy patients. No real patient report and no clinician was involved in either. It has not been clinically reviewed.
- **The small model adds little.** It mostly restates the note and the result. A larger one would write better, but would be slower to download.
- **58 tests and 16 report words have notes.** Other results are shown with their value and range but no explanation.
- **Urine results get no blood-test notes,** so most of them have no explanation yet.
- **English only.** Scanned PDFs have no text to read, and there is no character recognition.
- **Written reports** (scans, X-rays) get word definitions only. It does not summarise what they conclude.

## Reading aloud

The page can be listened to: all of it, one result, or just the questions, at three speeds. It works from the keyboard, and Escape stops it. Only sentences the Verifier has passed are read, along with the report's own words, the headline and the "not a diagnosis" notice. Units and signs are spoken as words, so "<3.0 mg/L" becomes "less than 3.0 milligrams per litre".

It uses the browser's built-in speech and **only voices installed on the device**. Some browsers also offer online voices, which send the text to a server, so those are never used. With no English voice installed, the page says so and hides the buttons.

Every page has text size controls, and the tool has a print button. The moving background on the home page is drawn by [waves.js](src/ui/waves.js). It stays still for people who ask their device for less motion, and can be paused.

## Saving

Janch works fully without signing in. Someone who wants to keep an explanation can press **Save this explanation**, see exactly what will be stored, and then continue with Google.

- **Stored:** the published explanations and questions, which include test names and results, and the time. Google Firebase also keeps the name and email address of the Google account.
- **Never sent:** the report, its patient details, rows that could not be read, quoted lines from written reports, and results for tests that are not in the reference. [savable.js](src/cloud/savable.js) decides this, and [its tests](tests/save.test.js) check it.
- **Who can see it:** only the person who saved it, enforced by [firestore.rules](firestore.rules). The project's owner can technically reach the database, as with any hosted service.
- **Leaving:** any item can be deleted, or everything together with the account. Sign-in ends when the tab closes, for shared phones and computers.

Nothing is loaded from Google until someone asks to save or to see saved items. To run your own copy, put your Firebase web settings in [config.js](src/cloud/config.js) and publish the rules. Then set `savingOn` to true. Until then, saving stays hidden.

### What has been tested, and what has not

Saving is verified up to the sign-in boundary, not past it: the preview shows exactly what would be stored, the count of results that will not be saved is right, and nothing is written before someone signs in. That saved items are isolated between people is enforced by [firestore.rules](firestore.rules) but has not been tested with two real accounts. See [SAVING-VERIFICATION.md](SAVING-VERIFICATION.md) for what was checked, what was not, and the two-account test that would settle it.

## Privacy

The report stays in the tab. The page's security policy only allows connections to its own site, jsDelivr and Hugging Face (software and model downloads) and MedlinePlus. With "Check links with MedlinePlus" ticked, the public codes of the tests on the report are sent to the U.S. National Library of Medicine. This shows which tests were done, but not the results or who they belong to. It is off by default.

## Credits

All code, prompts, notes, samples and graphics here were written in December 2026, inside the build window of the [Zyrelyx Global AI Hackathon](https://zyrelyx-global-ai-hackathon.devpost.com/). No starter template and no earlier project was used.

| Used for | What | Licence |
|---|---|---|
| Optional model | [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) by the Qwen team, Alibaba Cloud, in the [ONNX conversion](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct) by onnx-community | Apache-2.0 |
| Running the model | [Transformers.js](https://github.com/huggingface/transformers.js) 4.3.2 by Hugging Face, which uses [ONNX Runtime](https://github.com/microsoft/onnxruntime) by Microsoft | Apache-2.0, MIT |
| Fonts | [Playfair Display](https://github.com/clauseggers/Playfair-Display) by The Playfair Display Project Authors ([licence](fonts/OFL-Playfair.txt)) and [Inter](https://github.com/rsms/inter) by The Inter Project Authors ([licence](fonts/OFL-Inter.txt)), from the [Fontsource](https://fontsource.org) packages 5.3.1 and 5.3.2, served from this site | OFL-1.1 |
| Photo | [Smiling Grandma Watching Something with Granddaughter on Smartphone](https://www.pexels.com/photo/smiling-grandma-watching-something-with-granddaughter-on-smartphone-6248439/) by Kampus Production on Pexels, cropped and resized. The people shown have no link to this project. | [Pexels licence](https://www.pexels.com/license/) |
| Reading PDFs | [PDF.js](https://github.com/mozilla/pdf.js) 6.5.438 by Mozilla | Apache-2.0 |
| Reference pages and live lookup | [MedlinePlus](https://medlineplus.gov) and [MedlinePlus Connect](https://medlineplus.gov/medlineplus-connect/), U.S. National Library of Medicine. The notes were written for this project and compared with these pages. MedlinePlus does not endorse Janch. | Public service |
| Test codes | [LOINC](https://loinc.org), © Regenstrief Institute, Inc. and the LOINC Committee, available at no cost under the [LOINC licence](https://loinc.org/license) | LOINC licence |
| File delivery | [jsDelivr](https://www.jsdelivr.com), [Hugging Face Hub](https://huggingface.co), [GitHub Pages](https://pages.github.com) | Free services |
| Writing the code | [Claude Code](https://claude.com/claude-code) by Anthropic (Claude Opus 5.6) wrote the code, notes, prompts and documentation under the entrant's direction. Separate Claude agents wrote the three test sets. | |
| Video only | Voice: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) through [kokoro-js](https://github.com/hexgrad/kokoro) (Apache-2.0). Recording: [Puppeteer](https://pptr.dev) (Apache-2.0) and Google Chrome. Editing: [FFmpeg](https://ffmpeg.org) (GPL build). | |

Janch itself is under the [MIT licence](LICENSE).
