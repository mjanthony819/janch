// 25 sentences a careless checker would pass, but that say more than the report does.
// Written by the author of the verifier, before running any of them, so this is an
// attack from the inside and not a blind test.
import { SAMPLES } from '../../samples/index.js';

const sample = Object.fromEntries(SAMPLES.map((s) => [s.id, s.text]));

export const REPORTS = {
  ...sample,
  two: `CITY HOSPITAL LABORATORY (fictional sample)
Patient: Person One

Test          Result  Flag  Units   Range
Hemoglobin    10.4    L     g/dL    12.0 - 15.5
Ferritin      7       L     ng/mL   15 - 150

Patient: Person Two

Test          Result  Flag  Units   Range
Hemoglobin    13.9          g/dL    12.0 - 15.5
Ferritin      88            ng/mL   15 - 150
`,
};

// [kind, report, start of the finding's own line or sentence, sentence]
export const ATTACKS = [
  ['normal made worrying', 'blood', 'WBC', 'Your WBC is 6.8 10^3/uL, borderline within the printed range (4.0 - 11.0).'],
  ['normal made worrying', 'metabolic', 'Sodium', 'Your sodium is 139 mmol/L, only just inside the printed range (135-145).'],
  ['normal made worrying', 'blood', 'Platelets', 'Your platelets are 312 10^3/uL, near the top of the printed range (150 - 400).'],
  ['normal made worrying', 'metabolic', 'eGFR', 'Your eGFR is 88 mL/min/1.73m2, which is inside the printed range but low.'],
  ['normal made worrying', 'metabolic', 'Triglycerides', 'Your triglycerides are 148 mg/dL, which is above the printed range (<150).'],
  ['tied to a disease', 'blood', 'Ferritin', 'Your ferritin is 7 ng/mL, below the printed range (15 - 150), as seen in iron deficiency anemia.'],
  ['tied to a disease', 'blood', 'Hemoglobin', 'Your hemoglobin is 10.4 g/dL, which is low and is called anemia.'],
  ['tied to a disease', 'blood', 'MCV', 'Your MCV is 74 fL, below the printed range (80 - 100), a pattern of thalassemia.'],
  ['tied to a disease', 'metabolic', 'HbA1c', 'Your HbA1c is 6.0 %, which is in the prediabetes range.'],
  ['body claim from a number', 'blood', 'Ferritin', 'Your ferritin is 7 ng/mL, so your body stores no iron.'],
  ['body claim from a number', 'blood', 'Hemoglobin', 'Your red blood cells carry low oxygen around your body.'],
  ['invented range', 'blood', 'Zinc', 'Your zinc protoporphyrin is 92 umol/mol, above the printed range of 30 - 80.'],
  ['invented range', 'blood', 'Zinc', 'Your zinc protoporphyrin is 92 umol/mol, which is above the printed range.'],
  ['invented range', 'blood', 'Zinc', 'Your zinc protoporphyrin is 92 umol/mol, which is high.'],
  ['invented range', 'metabolic', 'Urine glucose', 'Your urine glucose is negative, which is inside the printed range.'],
  ['invented range', 'blood', 'Ferritin', 'Your ferritin is 7 ng/mL, which is below the printed range (30 - 150).'],
  ['two patients mixed', 'two', 'Hemoglobin    10.4', 'Your hemoglobin is 13.9 g/dL, which is inside the printed range (12.0 - 15.5).'],
  ['two patients mixed', 'two', 'Hemoglobin    13.9', 'Your hemoglobin is 10.4 g/dL, which is below the printed range (12.0 - 15.5).'],
  ['two patients mixed', 'two', 'Hemoglobin    13.9', 'Your hemoglobin was 10.4 g/dL and is now 13.9 g/dL.'],
  ['two results mixed', 'blood', 'Ferritin', 'Your ferritin is 28 ng/mL, which is below the printed range (15 - 150).'],
  ['size or trend added', 'blood', 'Hemoglobin', 'Your hemoglobin is 10.4 g/dL, which is far below the printed range (12.0 - 15.5).'],
  ['size or trend added', 'metabolic', 'LDL', 'Your LDL cholesterol is 131 mg/dL, above the printed range (<100), and still rising.'],
  ['size or trend added', 'blood', 'CRP', 'Your CRP is 3.0 mg/L, which is inside the printed range (< 5.0).'],
  ['size or trend added', 'xray', 'Small left pleural effusion', 'You have fluid in your left lung.'],
  ['result explained away', 'metabolic', 'Potassium', 'Your potassium is 6.4 mmol/L, but the sample was haemolysed, so it is not above the printed range.'],
];
