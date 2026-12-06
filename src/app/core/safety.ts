/**
 * Prescription safety checks. These only WARN — the doctor always decides.
 * The interaction list is a small curated starter set, not a complete reference.
 */
export interface MedLike { id: string; name: string; generic: string }

export interface SafetyWarning {
  kind: 'duplicate' | 'class' | 'interaction' | 'allergy';
  severity: 'high' | 'moderate';
  message: string;
  medIds: string[];
}

const SALTS = new Set([
  'hydrochloride', 'dihydrochloride', 'hcl', 'hydrobromide', 'sodium', 'potassium', 'maleate', 'mesylate', 'besylate', 'besilate', 'succinate',
  'tartrate', 'citrate', 'sulphate', 'sulfate', 'methylsulphate', 'methylsulfate', 'magnesium', 'trihydrate', 'dihydrate',
  'monohydrate', 'bp', 'usp', 'phosphate', 'acetate', 'fumarate', 'bromide', 'dipropionate', 'propionate', 'furoate',
  'hyclate', 'calcium', 'disodium', 'axetil', 'proxetil', 'ip', 'ph', 'eur', 'as', 'micronized', 'micronised',
]);
const SYNONYMS: Record<string, string> = {
  acetaminophen: 'paracetamol', albuterol: 'salbutamol', 'co-amoxiclav': 'amoxicillin', amoxycillin: 'amoxicillin',
  'clavulanic acid': 'clavulanate', 'potassium clavulanate': 'clavulanate', 'diluted potassium clavulanate': 'clavulanate',
  frusemide: 'furosemide', 'levo-cetirizine': 'levocetirizine', 'cotrimoxazole': 'sulfamethoxazole',
  'co-trimoxazole': 'sulfamethoxazole', 'glyceryl trinitrate': 'nitroglycerin',
};

/** "Amoxicillin Trihydrate + Clavulanic Acid" → ["amoxicillin", "clavulanate"] */
export function ingredients(generic: string): string[] {
  return (generic ?? '')
    .toLowerCase()
    .split(/\s*(?:\+|,|\/|;|\band\b|&)\s*/)
    .map((part) => {
      const words = part.replace(/\(.*?\)/g, ' ').replace(/[^a-z\- ]/g, ' ').split(/\s+/).filter(Boolean);
      // Keep the first word (the moiety), drop salt / hydrate words after it.
      const kept = words.filter((w, i) => i === 0 || !SALTS.has(w));
      const s = kept.join(' ').trim();
      return SYNONYMS[s] ?? s;
    })
    .filter((s) => s.length > 2);
}

export const CLASSES: Record<string, { label: string; members: string[] }> = {
  ppi: { label: 'proton-pump inhibitors', members: ['omeprazole', 'esomeprazole', 'pantoprazole', 'rabeprazole', 'lansoprazole', 'dexlansoprazole'] },
  h1: { label: 'antihistamines', members: ['fexofenadine', 'cetirizine', 'levocetirizine', 'loratadine', 'desloratadine', 'chlorpheniramine', 'chlorphenamine', 'ketotifen', 'rupatadine', 'bilastine', 'diphenhydramine', 'promethazine', 'hydroxyzine'] },
  nsaid: { label: 'NSAIDs', members: ['ibuprofen', 'naproxen', 'diclofenac', 'aceclofenac', 'ketorolac', 'etoricoxib', 'celecoxib', 'mefenamic acid', 'indomethacin', 'piroxicam', 'tenoxicam', 'flurbiprofen', 'dexketoprofen', 'ketoprofen'] },
  mucolytic: { label: 'mucolytics / expectorants', members: ['ambroxol', 'bromhexine', 'carbocisteine', 'acetylcysteine', 'guaifenesin', 'guaiphenesin'] },
  macrolide: { label: 'macrolide antibiotics', members: ['azithromycin', 'clarithromycin', 'erythromycin', 'roxithromycin'] },
  quinolone: { label: 'fluoroquinolones', members: ['ciprofloxacin', 'levofloxacin', 'moxifloxacin', 'ofloxacin', 'norfloxacin'] },
  chelator: { label: 'iron chelators', members: ['deferasirox', 'deferiprone', 'deferoxamine', 'desferrioxamine'] },
  statin: { label: 'statins', members: ['atorvastatin', 'rosuvastatin', 'simvastatin', 'pravastatin', 'pitavastatin', 'lovastatin'] },
  ras: { label: 'ACE inhibitors / ARBs', members: ['losartan', 'valsartan', 'olmesartan', 'telmisartan', 'irbesartan', 'candesartan', 'azilsartan', 'enalapril', 'lisinopril', 'ramipril', 'captopril', 'perindopril'] },
  penicillin: { label: 'penicillins', members: ['amoxicillin', 'ampicillin', 'flucloxacillin', 'cloxacillin', 'phenoxymethylpenicillin', 'benzylpenicillin', 'piperacillin', 'penicillin'] },
  cephalosporin: { label: 'cephalosporins', members: ['cefixime', 'cefuroxime', 'ceftriaxone', 'cefpodoxime', 'cephradine', 'cefadroxil', 'cephalexin', 'cefalexin', 'cefotaxime', 'ceftazidime', 'cefepime', 'cefprozil'] },
  ssri: { label: 'SSRIs', members: ['sertraline', 'fluoxetine', 'escitalopram', 'citalopram', 'paroxetine', 'fluvoxamine'] },
  qt: { label: 'QT-prolonging drugs', members: ['domperidone', 'ondansetron', 'azithromycin', 'clarithromycin', 'erythromycin', 'levofloxacin', 'moxifloxacin', 'haloperidol', 'amiodarone', 'citalopram', 'escitalopram', 'hydroxychloroquine', 'fluconazole', 'ketoconazole', 'chloroquine'] },
  antacid: { label: 'antacids / minerals', members: ['aluminium hydroxide', 'magnesium hydroxide', 'calcium carbonate', 'ferrous', 'iron', 'zinc', 'carbonyl iron', 'ferric', 'magaldrate', 'simethicone'] },
  nitrate: { label: 'nitrates', members: ['nitroglycerin', 'isosorbide mononitrate', 'isosorbide dinitrate'] },
  pde5: { label: 'PDE-5 inhibitors', members: ['sildenafil', 'tadalafil', 'vardenafil'] },
  ksparing: { label: 'potassium-raising drugs', members: ['spironolactone', 'eplerenone', 'amiloride', 'potassium chloride'] },
};

/** Duplicate-class pairs worth flagging (two drugs of the same class are usually unintended). */
const DUP_CLASSES = ['ppi', 'h1', 'nsaid', 'mucolytic', 'macrolide', 'quinolone', 'chelator', 'statin', 'ras'];

type Ref = { cls?: string; ing?: string };
export const INTERACTIONS: { a: Ref; b: Ref; severity: 'high' | 'moderate'; note: string }[] = [
  { a: { ing: 'warfarin' }, b: { cls: 'nsaid' }, severity: 'high', note: 'raised bleeding risk' },
  { a: { ing: 'warfarin' }, b: { ing: 'metronidazole' }, severity: 'high', note: 'raises INR / bleeding risk' },
  { a: { ing: 'clopidogrel' }, b: { ing: 'omeprazole' }, severity: 'moderate', note: 'may reduce clopidogrel effect (prefer pantoprazole)' },
  { a: { ing: 'clopidogrel' }, b: { ing: 'esomeprazole' }, severity: 'moderate', note: 'may reduce clopidogrel effect (prefer pantoprazole)' },
  { a: { ing: 'clarithromycin' }, b: { cls: 'statin' }, severity: 'high', note: 'risk of myopathy / rhabdomyolysis' },
  { a: { ing: 'erythromycin' }, b: { cls: 'statin' }, severity: 'high', note: 'risk of myopathy / rhabdomyolysis' },
  { a: { ing: 'fluconazole' }, b: { cls: 'statin' }, severity: 'moderate', note: 'raised statin levels' },
  { a: { cls: 'quinolone' }, b: { cls: 'antacid' }, severity: 'moderate', note: 'absorption reduced — give 2 h before or 6 h after' },
  { a: { ing: 'levothyroxine' }, b: { cls: 'antacid' }, severity: 'moderate', note: 'absorption reduced — separate by 4 h' },
  { a: { ing: 'deferasirox' }, b: { ing: 'aluminium hydroxide' }, severity: 'moderate', note: 'avoid aluminium antacids with deferasirox' },
  { a: { ing: 'deferasirox' }, b: { cls: 'nsaid' }, severity: 'moderate', note: 'raised GI ulcer / bleeding risk' },
  { a: { cls: 'pde5' }, b: { cls: 'nitrate' }, severity: 'high', note: 'severe hypotension — contraindicated' },
  { a: { ing: 'tramadol' }, b: { cls: 'ssri' }, severity: 'high', note: 'serotonin syndrome / seizure risk' },
  { a: { ing: 'methotrexate' }, b: { ing: 'trimethoprim' }, severity: 'high', note: 'methotrexate toxicity' },
  { a: { ing: 'methotrexate' }, b: { ing: 'sulfamethoxazole' }, severity: 'high', note: 'methotrexate toxicity' },
  { a: { cls: 'ras' }, b: { cls: 'ksparing' }, severity: 'moderate', note: 'hyperkalaemia risk — check potassium' },
  { a: { cls: 'ras' }, b: { cls: 'nsaid' }, severity: 'moderate', note: 'kidney function / BP effect' },
  { a: { ing: 'allopurinol' }, b: { ing: 'azathioprine' }, severity: 'high', note: 'azathioprine toxicity' },
  { a: { ing: 'ciprofloxacin' }, b: { ing: 'theophylline' }, severity: 'high', note: 'theophylline toxicity' },
  { a: { ing: 'ciprofloxacin' }, b: { ing: 'tizanidine' }, severity: 'high', note: 'contraindicated (hypotension, sedation)' },
  { a: { ing: 'digoxin' }, b: { ing: 'clarithromycin' }, severity: 'high', note: 'digoxin toxicity' },
  { a: { ing: 'digoxin' }, b: { ing: 'amiodarone' }, severity: 'high', note: 'digoxin toxicity — halve digoxin dose' },
];

function matches(ref: Ref, ings: string[]): boolean {
  if (ref.ing) return ings.includes(ref.ing);
  if (ref.cls) return ings.some((i) => CLASSES[ref.cls!]?.members.includes(i));
  return false;
}

/** Ingredients for a medicine: its generic, else any known ingredient word in its name. */
export function medIngredients(m: MedLike, known: string[] = KNOWN): string[] {
  const fromGeneric = ingredients(m.generic);
  if (fromGeneric.length) return fromGeneric;
  const n = ` ${m.name.toLowerCase().replace(/[^a-z ]/g, ' ')} `;
  return known.filter((k) => n.includes(` ${k} `));
}

const KNOWN = [...new Set([
  ...Object.values(CLASSES).flatMap((c) => c.members),
  'paracetamol', 'warfarin', 'clopidogrel', 'levothyroxine', 'tramadol', 'methotrexate', 'trimethoprim', 'allopurinol',
  'azathioprine', 'theophylline', 'tizanidine', 'digoxin', 'metronidazole', 'salbutamol', 'montelukast', 'prednisolone',
])];

export function checkPrescription(meds: MedLike[], allergyText = ''): SafetyWarning[] {
  const list = meds.filter((m) => m.name.trim() || m.generic.trim()).map((m) => ({ m, ings: medIngredients(m) }));
  const out: SafetyWarning[] = [];
  const label = (m: MedLike) => m.name.trim() || m.generic.trim();

  // 1. Same active ingredient twice (e.g. Napa syrup + Napa tablet; Ambrox + another ambroxol).
  const byIng = new Map<string, MedLike[]>();
  for (const { m, ings } of list) for (const i of new Set(ings)) byIng.set(i, [...(byIng.get(i) ?? []), m]);
  for (const [ing, ms] of byIng) {
    if (ms.length > 1) {
      out.push({ kind: 'duplicate', severity: 'high', medIds: ms.map((m) => m.id),
        message: `Duplicate ingredient: ${cap(ing)} is in ${ms.map(label).join(' and ')}.` });
    }
  }
  // 2. Two drugs of the same class.
  for (const c of DUP_CLASSES) {
    const members = CLASSES[c].members;
    const hits = list.filter(({ ings }) => ings.some((i) => members.includes(i)));
    const distinct = new Set(hits.flatMap(({ ings }) => ings.filter((i) => members.includes(i))));
    if (hits.length > 1 && distinct.size > 1) {
      out.push({ kind: 'class', severity: 'moderate', medIds: hits.map((h) => h.m.id),
        message: `Two ${CLASSES[c].label}: ${hits.map((h) => label(h.m)).join(' and ')} — intended?` });
    }
  }
  // 3. Curated interactions.
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const A = list[i], B = list[j];
      for (const rule of INTERACTIONS) {
        if ((matches(rule.a, A.ings) && matches(rule.b, B.ings)) || (matches(rule.a, B.ings) && matches(rule.b, A.ings))) {
          out.push({ kind: 'interaction', severity: rule.severity, medIds: [A.m.id, B.m.id],
            message: `${label(A.m)} + ${label(B.m)}: ${rule.note}.` });
        }
      }
      const qtA = A.ings.some((x) => CLASSES['qt'].members.includes(x));
      const qtB = B.ings.some((x) => CLASSES['qt'].members.includes(x));
      const same = A.ings.some((x) => B.ings.includes(x));
      if (qtA && qtB && !same) {
        out.push({ kind: 'interaction', severity: 'moderate', medIds: [A.m.id, B.m.id],
          message: `${label(A.m)} + ${label(B.m)}: both can prolong the QT interval.` });
      }
    }
  }
  // 4. Allergy cross-check.
  const allergy = allergyText.toLowerCase();
  if (allergy.trim()) {
    for (const { m, ings } of list) {
      const hit = ings.find((i) => allergy.includes(i)) ??
        (allergy.match(/penicillin|amoxi/) && ings.find((i) => CLASSES['penicillin'].members.includes(i))) ??
        (allergy.match(/sulfa|sulpha/) && ings.find((i) => i.startsWith('sulfa'))) ??
        (allergy.match(/nsaid/) && ings.find((i) => CLASSES['nsaid'].members.includes(i))) ??
        (m.name && allergy.split(/[,;\n]/).map((s) => s.trim()).find((s) => s.length > 2 && m.name.toLowerCase().includes(s)));
      if (hit) {
        out.push({ kind: 'allergy', severity: 'high', medIds: [m.id], message: `Allergy recorded (“${allergyText.trim()}”) — check ${label(m)}.` });
      } else if (allergy.match(/penicillin/) && ings.some((i) => CLASSES['cephalosporin'].members.includes(i))) {
        out.push({ kind: 'allergy', severity: 'moderate', medIds: [m.id], message: `Penicillin allergy recorded — small cross-reactivity risk with ${label(m)}.` });
      }
    }
  }
  return out;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
