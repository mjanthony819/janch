// What each lab test measures, in plain words.
//
// Every `about` line was written for this project and checked against the
// MedlinePlus page (U.S. National Library of Medicine) for the LOINC code
// beside it. The lines say what is being measured and nothing else: no
// conditions, no causes, and no reference ranges. Ranges only ever come from
// the patient's own report.
//
// Fields: id, plain name, LOINC code, MedlinePlus path, aliases, about.

const ML = 'https://medlineplus.gov/';

const rows = [
  // Blood count
  ['hemoglobin', 'Hemoglobin', '718-7', 'bloodcounttests.html', ['haemoglobin', 'hgb', 'hb'], 'Hemoglobin is the iron-rich protein in red blood cells that carries oxygen around the body.'],
  ['hematocrit', 'Hematocrit', '4544-3', 'lab-tests/hematocrit-test', ['haematocrit', 'hct', 'pcv', 'packed cell volume'], 'Hematocrit is the share of your blood that is made up of red blood cells.'],
  ['wbc', 'White blood cells', '6690-2', 'lab-tests/white-blood-count-wbc', ['wbc', 'wbc count', 'white blood cell count', 'white blood count', 'white cell count', 'total leukocyte count', 'total leucocyte count', 'leukocytes', 'leucocytes', 'tlc'], 'White blood cells are part of the immune system, and this test counts them.'],
  ['rbc', 'Red blood cells', '789-8', 'bloodcounttests.html', ['rbc', 'rbc count', 'red blood cell count', 'red cell count', 'erythrocytes', 'erythrocyte count'], 'Red blood cells carry oxygen around the body, and this test counts them.'],
  ['platelets', 'Platelets', '777-3', 'lab-tests/platelet-tests', ['platelet count', 'plt', 'thrombocytes'], 'Platelets are small blood cells that help blood to clot.'],
  ['mcv', 'MCV', '787-2', 'lab-tests/mcv-mean-corpuscular-volume', ['mean corpuscular volume', 'mean cell volume'], 'MCV is the average size of your red blood cells.'],
  ['mch', 'MCH', '785-6', 'lab-tests/red-blood-cell-rbc-indices', ['mean corpuscular hemoglobin', 'mean corpuscular haemoglobin', 'mean cell hemoglobin'], 'MCH is the average amount of hemoglobin in each red blood cell.'],
  ['mchc', 'MCHC', '786-4', 'lab-tests/red-blood-cell-rbc-indices', ['mean corpuscular hemoglobin concentration', 'mean corpuscular haemoglobin concentration', 'mean cell hemoglobin concentration'], 'MCHC shows how concentrated the hemoglobin is inside your red blood cells.'],
  ['rdw', 'RDW', '788-0', 'bloodcounttests.html', ['rdw-cv', 'rdw cv', 'red cell distribution width', 'red blood cell distribution width'], 'RDW shows how much your red blood cells vary in size.'],
  ['neutrophils', 'Neutrophils', '770-8', 'lab-tests/blood-differential', ['neutrophil', 'neut', 'neutrophil count', 'absolute neutrophil count', 'absolute neutrophils', 'neutrophils absolute', 'anc', 'segmented neutrophils', 'polymorphs'], 'Neutrophils are one type of white blood cell.'],
  ['lymphocytes', 'Lymphocytes', '736-9', 'lab-tests/blood-differential', ['lymphocyte', 'lymph', 'lymphs', 'lymphocyte count', 'absolute lymphocyte count', 'absolute lymphocytes', 'lymphocytes absolute'], 'Lymphocytes are one type of white blood cell.'],
  ['monocytes', 'Monocytes', '5905-5', 'lab-tests/blood-differential', ['monocyte', 'mono', 'absolute monocytes', 'absolute monocyte count', 'monocytes absolute'], 'Monocytes are one type of white blood cell.'],
  ['eosinophils', 'Eosinophils', '713-8', 'lab-tests/blood-differential', ['eosinophil', 'eos', 'absolute eosinophils', 'absolute eosinophil count', 'eosinophils absolute'], 'Eosinophils are one type of white blood cell.'],
  ['basophils', 'Basophils', '706-2', 'lab-tests/blood-differential', ['basophil', 'baso', 'absolute basophils', 'absolute basophil count', 'basophils absolute'], 'Basophils are one type of white blood cell.'],
  ['esr', 'ESR', '4537-7', 'lab-tests/erythrocyte-sedimentation-rate-esr', ['erythrocyte sedimentation rate', 'sed rate', 'sedimentation rate'], 'ESR measures how quickly red blood cells settle to the bottom of a test tube.'],
  ['crp', 'CRP', '1988-5', 'lab-tests/c-reactive-protein-crp-test', ['c-reactive protein', 'c reactive protein', 'hs-crp', 'hscrp', 'high sensitivity crp'], 'CRP is a protein your liver makes when there is inflammation somewhere in the body.'],

  // Sugar
  ['glucose', 'Glucose', '2345-7', 'bloodglucose.html', ['blood glucose', 'blood sugar', 'fasting glucose', 'glucose fasting', 'fasting blood sugar', 'fasting blood glucose', 'fbs', 'fasting plasma glucose', 'random glucose', 'random blood sugar', 'glucose random', 'plasma glucose', 'serum glucose', 'glucose serum'], 'Glucose is the main sugar in your blood, and your body uses it for energy.'],
  ['a1c', 'Hemoglobin A1c', '4548-4', 'lab-tests/hemoglobin-a1c-hba1c-test', ['a1c', 'hba1c', 'hb a1c', 'hgb a1c', 'haemoglobin a1c', 'glycated hemoglobin', 'glycated haemoglobin', 'glycosylated hemoglobin'], 'Hemoglobin A1c reflects your average blood sugar over the past two to three months.'],

  // Kidneys and salts
  ['creatinine', 'Creatinine', '2160-0', 'lab-tests/creatinine-test', ['serum creatinine', 'creatinine serum', 'creat', 's creatinine'], 'Creatinine is a normal waste product from your muscles that the kidneys filter out of the blood.'],
  ['bun', 'Blood urea nitrogen', '3094-0', 'lab-tests/bun-blood-urea-nitrogen', ['bun', 'urea nitrogen', 'urea nitrogen bun'], 'Urea nitrogen is a waste product from breaking down protein, and the kidneys remove it from the blood.'],
  ['egfr', 'eGFR', '33914-3', 'kidneytests.html', ['estimated gfr', 'gfr', 'estimated glomerular filtration rate', 'glomerular filtration rate'], 'eGFR is an estimate of how well your kidneys are filtering your blood.'],
  ['uric-acid', 'Uric acid', '3084-1', 'lab-tests/uric-acid-test', ['serum uric acid', 'urate'], 'Uric acid is a normal waste product that your body makes when it breaks down substances called purines.'],
  ['acr', 'Urine albumin-to-creatinine ratio', '9318-7', 'lab-tests/microalbumin-creatinine-ratio', ['acr', 'uacr', 'urine acr', 'albumin/creat ratio', 'albumin/creatinine ratio', 'albumin creatinine ratio', 'microalbumin creatinine ratio', 'microalbumin/creatinine ratio'], 'This test checks how much of the protein albumin is in your urine.'],
  ['sodium', 'Sodium', '2951-2', 'lab-tests/electrolyte-panel', ['na', 'serum sodium', 'na+'], 'Sodium is a mineral that helps balance the water in your body.'],
  ['potassium', 'Potassium', '2823-3', 'lab-tests/electrolyte-panel', ['k', 'serum potassium', 'k+'], 'Potassium is a mineral that helps your nerves and muscles work.'],
  ['chloride', 'Chloride', '2075-0', 'lab-tests/chloride-blood-test', ['cl', 'serum chloride', 'cl-'], 'Chloride is a mineral that helps balance the fluids in your body.'],
  ['co2', 'Carbon dioxide (bicarbonate)', '2028-9', 'lab-tests/carbon-dioxide-co2-in-blood', ['co2', 'carbon dioxide', 'bicarbonate', 'hco3', 'total co2', 'tco2'], 'Carbon dioxide in blood is mostly bicarbonate, which helps keep the balance of acids in your body.'],
  ['calcium', 'Calcium', '17861-6', 'calcium.html', ['ca', 'serum calcium', 'total calcium', 'calcium total'], 'Calcium is a mineral that bones, muscles and nerves all use.'],
  ['magnesium', 'Magnesium', '19123-9', 'lab-tests/magnesium-blood-test', ['mg', 'serum magnesium'], 'Magnesium is a mineral that helps your muscles, nerves and heart work.'],
  ['phosphate', 'Phosphate', '2777-1', 'lab-tests/phosphate-in-blood-test', ['phosphorus', 'inorganic phosphorus', 'serum phosphorus', 'phos'], 'Phosphate is a mineral salt in your blood that contains phosphorus.'],

  // Liver and proteins
  ['alt', 'ALT', '1742-6', 'lab-tests/alt-blood-test', ['alanine aminotransferase', 'alanine transaminase', 'sgpt', 'alt sgpt', 'sgpt alt'], 'ALT is an enzyme found mainly in the liver.'],
  ['ast', 'AST', '1920-8', 'lab-tests/ast-test', ['aspartate aminotransferase', 'aspartate transaminase', 'sgot', 'ast sgot', 'sgot ast'], 'AST is an enzyme found mainly in the liver, and also in the heart and muscles.'],
  ['alp', 'Alkaline phosphatase', '6768-6', 'lab-tests/alkaline-phosphatase', ['alp', 'alk phos', 'alkp'], 'Alkaline phosphatase is an enzyme found mostly in the liver, bile ducts and bones.'],
  ['ggt', 'GGT', '2324-2', 'lab-tests/gamma-glutamyl-transferase-ggt-test', ['gamma-glutamyl transferase', 'gamma glutamyl transferase', 'gamma gt', 'ggtp'], 'GGT is an enzyme found mainly in the liver.'],
  ['bilirubin', 'Bilirubin', '1975-2', 'lab-tests/bilirubin-blood-test', ['total bilirubin', 'bilirubin total', 't bili', 'serum bilirubin'], 'Bilirubin is a yellowish substance made when the body breaks down old red blood cells.'],
  ['direct-bilirubin', 'Direct bilirubin', '1968-7', 'lab-tests/bilirubin-blood-test', ['bilirubin direct', 'conjugated bilirubin', 'd bili'], 'Direct bilirubin is one form of bilirubin, a yellowish substance made when the body breaks down old red blood cells.'],
  ['albumin', 'Albumin', '1751-7', 'lab-tests/albumin-blood-test', ['serum albumin', 'alb'], 'Albumin is a protein made by the liver that helps keep fluid inside your blood vessels.'],
  ['total-protein', 'Total protein', '2885-2', 'lab-tests/globulin-test', ['protein total', 'serum protein', 'total proteins'], 'Total protein is the combined amount of the main proteins in your blood.'],
  ['ldh', 'LDH', '2532-0', 'lab-tests/lactate-dehydrogenase-ldh-test', ['lactate dehydrogenase', 'lactic acid dehydrogenase'], 'LDH is an enzyme that helps your cells make energy.'],
  ['ck', 'Creatine kinase', '2157-6', 'lab-tests/creatine-kinase-test', ['ck', 'cpk', 'creatine phosphokinase'], 'Creatine kinase is an enzyme that helps your muscles restore their energy supply.'],

  // Fats
  ['cholesterol', 'Total cholesterol', '2093-3', 'cholesterol.html', ['cholesterol', 'cholesterol total', 'serum cholesterol'], 'Cholesterol is a waxy, fat-like substance found in all the cells in your body.'],
  ['ldl', 'LDL cholesterol', '13457-7', 'cholesterol.html', ['ldl', 'ldl-c', 'ldl calculated', 'ldl cholesterol calculated', 'ldl chol', 'low density lipoprotein'], 'LDL is one of the particles that carries cholesterol through the blood.'],
  ['hdl', 'HDL cholesterol', '2085-9', 'cholesterol.html', ['hdl', 'hdl-c', 'hdl chol', 'high density lipoprotein'], 'HDL is one of the particles that carries cholesterol through the blood, back towards the liver.'],
  ['triglycerides', 'Triglycerides', '2571-8', 'lab-tests/triglycerides-test', ['triglyceride', 'trig', 'tg', 'serum triglycerides'], 'Triglycerides are a type of fat in your blood that the body uses for energy.'],

  // Thyroid and hormones
  ['tsh', 'TSH', '3016-3', 'thyroidtests.html', ['thyroid stimulating hormone', 'thyroid-stimulating hormone', 'thyrotropin'], 'TSH is the hormone that tells your thyroid gland how much thyroid hormone to make.'],
  ['ft4', 'Free T4', '3024-7', 'thyroidtests.html', ['ft4', 'free thyroxine', 't4 free', 'thyroxine free'], 'Free T4 is one of the hormones your thyroid gland makes.'],
  ['ft3', 'Free T3', '3051-0', 'thyroidtests.html', ['ft3', 'free triiodothyronine', 't3 free'], 'Free T3 is one of the hormones your thyroid gland makes.'],
  ['cortisol', 'Cortisol', '2143-6', 'lab-tests/cortisol-test', ['serum cortisol', 'morning cortisol', 'cortisol am'], 'Cortisol is a hormone made by the adrenal glands that helps your body respond to stress.'],
  ['psa', 'PSA', '2857-1', 'lab-tests/prostate-specific-antigen-psa-test', ['prostate specific antigen', 'prostate-specific antigen', 'total psa', 'psa total'], 'PSA is a protein made by the prostate gland.'],

  // Iron and vitamins
  ['ferritin', 'Ferritin', '2276-4', 'lab-tests/ferritin-blood-test', ['serum ferritin'], 'Ferritin is a protein that stores iron in your body.'],
  ['iron', 'Iron', '2498-4', 'lab-tests/iron-tests', ['serum iron', 'iron serum', 'fe'], 'Iron is a mineral your body uses to make hemoglobin.'],
  ['tibc', 'Total iron-binding capacity', '2500-7', 'lab-tests/iron-tests', ['tibc', 'total iron binding capacity', 'iron binding capacity'], 'This test shows how much iron your blood is able to carry.'],
  ['b12', 'Vitamin B12', '2132-9', 'lab-tests/vitamin-b-test', ['b12', 'vit b12', 'cobalamin', 'cyanocobalamin'], 'Vitamin B12 is a nutrient your body uses to make healthy blood cells.'],
  ['folate', 'Folate', '2284-8', 'lab-tests/vitamin-b-test', ['folic acid', 'serum folate', 'vitamin b9'], 'Folate is a B vitamin your body uses to make healthy blood cells.'],
  ['vitamin-d', 'Vitamin D', '1989-3', 'vitamind.html', ['vit d', '25-oh vitamin d', '25 hydroxy vitamin d', '25-hydroxy vitamin d', 'vitamin d 25-hydroxy', 'vitamin d 25-oh', '25-hydroxyvitamin d', 'vitamin d total'], 'Vitamin D helps your body absorb calcium.'],

  // Clotting
  ['pt', 'Prothrombin time', '5902-2', 'lab-tests/prothrombin-time-test-and-inr-ptinr', ['pt', 'pro time'], 'Prothrombin time is how many seconds a blood sample takes to form a clot.'],
  ['inr', 'INR', '6301-6', 'lab-tests/prothrombin-time-test-and-inr-ptinr', ['international normalized ratio', 'international normalised ratio', 'pt inr', 'pt/inr'], 'INR is a standard way to report clotting time so that results from different labs can be compared.'],

  // Urine
  ['specific-gravity', 'Urine specific gravity', '5811-5', 'urinalysis.html', ['specific gravity', 'sp gravity', 'sp gr'], 'Specific gravity shows how concentrated your urine is.'],
];

export const TESTS = rows.map(([id, name, loinc, path, aliases, about]) => ({
  id, name, loinc, url: ML + path, aliases, about,
}));

// Words that turn up in imaging and written reports. Same rule: say what the
// word means and stop there.
const words = [
  ['unremarkable', 'Unremarkable', ['unremarkable'], 'In a written report, "unremarkable" means the person reading the scan saw nothing there that stood out.'],
  ['effusion', 'Effusion', ['effusion', 'effusions'], 'An effusion is fluid collected in a space in the body.'],
  ['opacity', 'Opacity', ['opacity', 'opacities', 'opacification'], 'An opacity is an area that looks whiter or denser than its surroundings on a scan.'],
  ['nodule', 'Nodule', ['nodule', 'nodules'], 'A nodule is a small rounded spot or lump.'],
  ['lesion', 'Lesion', ['lesion', 'lesions'], 'A lesion is a general word for any area that looks different from the tissue around it.'],
  ['atelectasis', 'Atelectasis', ['atelectasis'], 'Atelectasis means part of a lung is not fully filled with air.'],
  ['degenerative', 'Degenerative change', ['degenerative'], 'Degenerative describes wear in a part of the body, such as a joint, over time.'],
  ['calcification', 'Calcification', ['calcification', 'calcifications', 'calcified'], 'A calcification is a small deposit of calcium in tissue.'],
  ['edema', 'Edema', ['edema', 'oedema'], 'Edema is swelling from extra fluid in tissue.'],
  ['hepatic', 'Hepatic', ['hepatic'], 'Hepatic means to do with the liver.'],
  ['renal', 'Renal', ['renal'], 'Renal means to do with the kidneys.'],
  ['bilateral', 'Bilateral', ['bilateral', 'bilaterally'], 'Bilateral means on both sides.'],
  ['acute', 'Acute', ['acute'], 'Acute means recent or sudden, as opposed to long-lasting.'],
  ['chronic', 'Chronic', ['chronic'], 'Chronic means long-lasting, as opposed to sudden.'],
  ['cardiomediastinal', 'Cardiomediastinal silhouette', ['cardiomediastinal'], 'The cardiomediastinal silhouette is the outline of the heart and the middle of the chest on an X-ray.'],
  ['pneumothorax', 'Pneumothorax', ['pneumothorax'], 'Pneumothorax is the word for air between the lung and the chest wall.'],
];

export const GLOSSARY = words.map(([id, name, aliases, about]) => ({ id, name, aliases, about }));

const squash = (s) => s.toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim();

const byAlias = new Map();
for (const t of TESTS) {
  for (const a of [t.name, ...t.aliases]) byAlias.set(squash(a), t);
}

/** Exact match on a normalised name. */
export function findTest(name) {
  const key = squash(name);
  if (byAlias.has(key)) return byAlias.get(key);
  // "Hemoglobin (Hgb)" or "Ferritin, serum": try the parts, then drop specimen words.
  for (const part of name.split(/[(),;]/).map(squash).filter(Boolean)) {
    if (byAlias.has(part)) return byAlias.get(part);
  }
  const bare = key.replace(/\b(serum|plasma|blood|whole|level|count|s|p)\b/g, ' ').replace(/\s+/g, ' ').trim();
  return byAlias.get(bare) ?? null;
}

export function getTest(id) {
  return TESTS.find((t) => t.id === id) ?? null;
}

export function getWord(id) {
  return GLOSSARY.find((w) => w.id === id) ?? null;
}
