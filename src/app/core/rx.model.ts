import { newId } from './pad.model';

export type Sex = '' | 'M' | 'F' | 'O';

export interface Patient {
  name: string;
  /** Manual age text, used when no date of birth is given (e.g. "32 y"). */
  age: string;
  /** Date of birth, yyyy-mm-dd. When set, age is calculated against the prescription date. */
  dob: string;
  sex: Sex;
  phone: string;
  /** Hospital / patient ID. */
  id: string;
  /** Legacy free-text weight (v2). Kept for old data; new data uses vitals.weightKg. */
  weight?: string;
}

/** Structured vitals. Stored as typed strings so half-typed values never get lost. */
export interface Vitals {
  weightKg: string;
  heightCm: string;
  temp: string;
  tempUnit: 'F' | 'C';
  bpSys: string;
  bpDia: string;
  spo2: string;
  pulse: string;
  resp: string;
  /** Occipito-frontal (head) circumference, for infants. */
  ofcCm: string;
}

export const DOSE_UNITS = ['tab', 'cap', 'ml', 'tsp', 'drop', 'puff', 'spray', 'sachet', 'supp', 'mg', 'mcg', 'g', 'IU', 'amp', 'vial', 'apply'] as const;
export const ROUTES = ['oral', 'sublingual', 'nasal', 'inhaled', 'nebulised', 'eye', 'ear', 'topical', 'rectal', 'vaginal', 'IV', 'IM', 'SC'] as const;
export type DoseUnit = (typeof DOSE_UNITS)[number] | '';
export type Route = (typeof ROUTES)[number] | '';

export interface Medicine {
  id: string;
  /** Printed name, e.g. "Syr. Napa 120 mg/5 ml". */
  name: string;
  /** Active ingredient(s), e.g. "Paracetamol" or "Amoxicillin + Clavulanic Acid". */
  generic: string;
  /** Amount per dose, e.g. "5" (with unit "ml"). */
  qty: string;
  unit: DoseUnit;
  route: Route;
  /** Daily pattern such as 1+0+1, or free text. */
  dose: string;
  /** Before / after meal etc. */
  timing: string;
  duration: string;
  /** Quick instruction chips (Continue, Empty stomach…). */
  chips: string[];
  note: string;
}

export interface Investigation {
  id: string;
  name: string;
  /** Optional instruction, e.g. "fasting", "before next transfusion". */
  instruction: string;
}

export interface Prescription {
  id: string;
  /** Human-facing prescription number, e.g. "K7Q-261207-003". */
  rxNo: string;
  date: string; // yyyy-mm-dd
  patient: Patient;
  vitals: Vitals;
  allergies: string;
  /** No known drug allergy (explicitly confirmed). */
  nkda: boolean;
  complaints: string;
  history: string;
  examination: string;
  diagnosis: string;
  investigations: Investigation[];
  medicines: Medicine[];
  advice: string;
  otherInstructions: string;
  followUp: string;
  /** Next visit date yyyy-mm-dd (can be printed in the footer). */
  nextVisit: string;
  updatedAt: number;
}

/** A reusable "order set": everything except the patient. */
export interface RxTemplate {
  id: string;
  name: string;
  data: Pick<Prescription, 'complaints' | 'examination' | 'investigations' | 'diagnosis' | 'medicines' | 'advice' | 'otherInstructions'>;
}

export function today(): string {
  return isoDate(new Date());
}

export function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function emptyVitals(): Vitals {
  return { weightKg: '', heightCm: '', temp: '', tempUnit: 'F', bpSys: '', bpDia: '', spo2: '', pulse: '', resp: '', ofcCm: '' };
}

export function emptyMedicine(partial: Partial<Medicine> = {}): Medicine {
  return {
    id: newId('med'), name: '', generic: '', qty: '', unit: '', route: '', dose: '', timing: '', duration: '',
    chips: [], note: '', ...partial,
  };
}

export function emptyInvestigation(partial: Partial<Investigation> = {}): Investigation {
  return { id: newId('inv'), name: '', instruction: '', ...partial };
}

export function emptyPatient(): Patient {
  return { name: '', age: '', dob: '', sex: '', phone: '', id: '' };
}

export function emptyRx(): Prescription {
  return {
    id: newId('rx'),
    rxNo: '',
    date: today(),
    patient: emptyPatient(),
    vitals: emptyVitals(),
    allergies: '',
    nkda: false,
    complaints: '',
    history: '',
    examination: '',
    diagnosis: '',
    investigations: [],
    medicines: [],
    advice: '',
    otherInstructions: '',
    followUp: '',
    nextVisit: '',
    updatedAt: Date.now(),
  };
}

export const DOSE_CHIPS = ['1+0+0', '0+0+1', '1+0+1', '1+1+1', '0+1+0', '1+1+1+1', 'SOS'];
export const TIMING_CHIPS = ['Before meal', 'After meal', 'With meal', 'At bedtime', 'Empty stomach'];
export const DURATION_CHIPS = ['3 days', '5 days', '7 days', '14 days', '1 month', 'Continue'];
/** Per-medicine instruction chips (English key → Bangla label used when printing in Bangla). */
export const NOTE_CHIPS = [
  'Continue', 'Empty stomach', 'Dissolve in water', 'At bedtime', 'Shake well', 'If fever > 100.4°F',
  'If needed (SOS)', 'Do not crush', 'Gargle', 'Rinse mouth after use', 'Each nostril', 'Until finished',
];
export const FORM_PREFIXES = ['Tab.', 'Cap.', 'Syr.', 'Susp.', 'Inj.', 'Drop', 'Oint.', 'Cream', 'Inh.', 'Sach.', 'Spray', 'Supp.', 'Neb.'];

/** Small starter list of generics; the doctor's own entries are learned on top. */
export const STARTER_DRUGS = [
  'Tab. Paracetamol 500 mg', 'Tab. Paracetamol 665 mg ER', 'Syr. Paracetamol 120 mg/5 ml',
  'Cap. Omeprazole 20 mg', 'Cap. Esomeprazole 20 mg', 'Tab. Pantoprazole 40 mg',
  'Tab. Cetirizine 10 mg', 'Tab. Fexofenadine 120 mg', 'Tab. Montelukast 10 mg',
  'Cap. Amoxicillin 500 mg', 'Tab. Azithromycin 500 mg', 'Tab. Cefixime 200 mg', 'Cap. Doxycycline 100 mg',
  'Tab. Metronidazole 400 mg', 'Tab. Ciprofloxacin 500 mg',
  'Tab. Metformin 500 mg', 'Tab. Gliclazide 80 mg', 'Tab. Amlodipine 5 mg', 'Tab. Losartan 50 mg',
  'Tab. Atorvastatin 10 mg', 'Tab. Bisoprolol 2.5 mg', 'Tab. Aspirin 75 mg', 'Tab. Clopidogrel 75 mg',
  'Tab. Domperidone 10 mg', 'Tab. Ondansetron 8 mg', 'ORS sachet', 'Tab. Zinc 20 mg',
  'Tab. Calcium + Vitamin D', 'Cap. Vitamin B complex', 'Tab. Folic acid 5 mg', 'Tab. Iron + Folic acid',
  'Tab. Naproxen 500 mg', 'Tab. Diclofenac 50 mg', 'Gel Diclofenac 1%',
  'Inh. Salbutamol 100 mcg', 'Syr. Salbutamol 2 mg/5 ml', 'Tab. Levothyroxine 50 mcg',
];

/** True when nothing meaningful has been typed yet. */
export function isBlank(rx: Prescription): boolean {
  const p = rx.patient;
  return !p.name && !p.age && !p.dob && !rx.complaints && !rx.diagnosis && !rx.advice &&
    rx.medicines.every((m) => !m.name.trim());
}
