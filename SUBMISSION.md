# Devpost submission text

**Project name:** Janch

**Tagline:** Your medical report in plain words, with every sentence checked against the report.

**Links:** Live page https://mjanthony819.github.io/janch/ · Code https://github.com/mjanthony819/janch · Video VIDEO_URL

**Built with:** javascript, html, css, node.js, transformers.js, onnx-runtime, webgpu, qwen, pdf.js, medlineplus-connect, github-pages

## Inspiration

Many patients now see their lab report before they see their doctor. The report is written for the doctor. A general chatbot will explain it, but it may also invent a normal range or name an illness. While building this we saw a small model do exactly that: asked about a ferritin result, it made up a range of "20 to 40 micrograms per liter" that was not on the report.

## What it does

You paste a report or open a PDF. Five agents work on it:

1. The **Extractor** reads each result, unit and range, and records where in the text it came from.
2. The **Lookup** agent attaches a plain note on what the test measures, with a MedlinePlus link.
3. The **Verifier** checks every finding and every sentence against the report, and refuses what it cannot trace.
4. The **Writer** explains each result in plain words.
5. The **Questioner** turns the results into questions for the doctor.

The page shows the explanation beside the report, lists rows it could not read, and shows what the Verifier refused. You can also type your own sentence and see if it gets past the Verifier. The page can be read aloud, using only voices installed on the device so the report is not sent anywhere.

**It is not a diagnosis,** and the page says so at the top at all times. The Verifier refuses sentences that state or hint at a diagnosis, a cause, a treatment or a verdict.

## How we built it

Everything runs in the browser tab, so the report is never uploaded and running it costs nothing per user. Someone who wants to keep an explanation can sign in with Google and save it. Only the explanations and questions they chose are stored, never the report. The agents share a board where each slot has one owner, and only the Verifier can publish. Refused drafts go back to the Writer with the reason for one more try, then a template takes over.

The Verifier is a fixed set of rules rather than a second model. Its default answer is no: a sentence passes only if each number, test name, direction and meaningful word can be traced to the report or the reference note.

The language model is optional. It is Qwen2.5-0.5B-Instruct, running on the user's own device. Without it, templates go through the same checks. No API key is used anywhere.

**Errors and edge cases:** time limits and a cut-off for a failing model, a retry and a bundled fallback for MedlinePlus, side-by-side results used only if the report shows which is newest, several ranges never chosen between, unreadable rows listed for the patient, and instructions planted in a report skipped and shown.

## Challenges

Our first blind test showed the Extractor reading a Free T4 of 0.91 as 0. Later ones showed it could take an old result for the current one. Both are now refused rather than guessed.

The model's smaller half-precision file produced broken text on our GPU. The Verifier refused all of the explanations it wrote in that run, and the page finished with templates. We then moved the GPU to full-precision weights, and it kept 6 of 7.

## Results

All numbers come from runs whose commands and output are in the repository. A separate AI agent wrote three test sets without seeing the code, and each was run once before we changed anything because of it. On those blind first runs the Verifier refused 264 of the 265 unsafe sentences it could score. The Extractor found 263 of 335 rows (79%), and three results were placed on the wrong side of their range. It also refused most harmless sentences: 51 of 138 passed.

We then attacked the Verifier with 25 sentences written to overstate a report, and 5 got through. After closing those gaps, a separate AI agent that had seen only the sample reports wrote 25 more, and 3 got through. All eight are listed in the README, are now refused, and are permanent tests.

After fixes, the same sets score higher, but they are no longer blind. Expect an unfamiliar report to score nearer the blind numbers.

With the optional model on 8 reports, the Verifier refused 78 of the 162 sentences the model wrote. 25 of its 44 explanations were kept, and templates covered the rest.

## Limitations

It can misread unusual layouts, so it should always be compared with the report. A new attacker may still find a sentence the Verifier misses. The test sets are small and made up, and no clinician has reviewed it. It is in English, has notes for 58 tests, and cannot read scanned pages. The small model adds little beyond restating the note and the result.

## What's next

Review by clinicians and testing with patients, more tests and languages, and text recognition for scanned reports.

## Credits

- **Optional model:** Qwen2.5-0.5B-Instruct by the Qwen team, Alibaba Cloud (Apache-2.0), ONNX conversion by onnx-community
- **Running the model:** Transformers.js 4.3.2 by Hugging Face (Apache-2.0), with ONNX Runtime by Microsoft (MIT)
- **Fonts:** Playfair Display by The Playfair Display Project Authors and Inter by The Inter Project Authors, from the Fontsource packages (SIL Open Font License 1.1)
- **Photo:** "Smiling Grandma Watching Something with Granddaughter on Smartphone" by Kampus Production on Pexels (Pexels licence)
- **Reading PDFs:** PDF.js 6.5.438 by Mozilla (Apache-2.0)
- **Reference:** MedlinePlus and MedlinePlus Connect, U.S. National Library of Medicine, which does not endorse Janch
- **Test codes:** LOINC, © Regenstrief Institute, Inc. and the LOINC Committee
- **Hosting and file delivery:** GitHub Pages, jsDelivr, Hugging Face Hub
- **Writing the code:** Claude Code by Anthropic (Claude Opus 5.6) wrote the code, notes, prompts and documentation under the entrant's direction. Separate Claude agents wrote the test sets.
- **Video:** voice by Kokoro-82M through kokoro-js (Apache-2.0), recorded with Puppeteer and Google Chrome, edited with FFmpeg
- No starter template and no earlier project was used.

## Testing instructions

Open https://mjanthony819.github.io/janch/app, choose "Blood count and iron" and press "Explain my report". No sign-in is needed. Then try "Chest X-ray, with a planted trap", and use "Test the verifier yourself" to try to get a diagnosis past it. The local model is optional and downloads 512 to 786 MB. To run the code: `npm start`, `npm test`, `npm run eval`.
