import {
  ChangeDetectionStrategy, ChangeDetectorRef, Component, computed, inject, signal,
} from '@angular/core';
import { ageInMonths, ageOn, bmi, bsa, formatAge, num, vitalWarnings } from '../../core/clinical';
import { doseReference } from '../../core/dose-helper';
import { defaultsForForm } from '../../core/drug-db';
import { DrugDbService } from '../../core/drug-db.service';
import { BN_PHRASES } from '../../core/i18n';
import { RxStore, TextField } from '../../core/rx.store';
import {
  DOSE_CHIPS, DOSE_UNITS, DURATION_CHIPS, DoseUnit, Medicine, NOTE_CHIPS, Patient, ROUTES, Route, Sex, TIMING_CHIPS, Vitals,
  isoDate,
} from '../../core/rx.model';
import { checkPrescription } from '../../core/safety';
import { SettingsStore } from '../../core/settings.store';

/** Read the value of an input/textarea/select event without `$any` in templates. */
export function valueOf(event: Event): string {
  return (event.target as HTMLInputElement).value;
}

export function checked(event: Event): boolean {
  return (event.target as HTMLInputElement).checked;
}

interface ClinicalField { key: TextField; label: string; placeholder: string; rows: number }

/** The left-hand form: patient, vitals, allergy, clinical notes, investigations, medicines, advice. */
@Component({
  selector: 'app-rx-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rx-editor.component.html',
})
export class RxEditorComponent {
  readonly store = inject(RxStore);
  readonly drugs = inject(DrugDbService);
  readonly settings = inject(SettingsStore);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly doseChips = DOSE_CHIPS;
  readonly timingChips = TIMING_CHIPS;
  readonly durationChips = DURATION_CHIPS;
  readonly noteChips = NOTE_CHIPS;
  readonly units = DOSE_UNITS;
  readonly routes = ROUTES;
  readonly valueOf = valueOf;
  readonly checked = checked;
  readonly investigationChips = ['CBC', 'Hb electrophoresis', 'S. ferritin', 'RBS', 'S. creatinine', 'SGPT', 'Urine R/M/E', 'X-ray chest P/A', 'CRP', 'Blood grouping & Rh'];
  readonly instructionChips = ['Fasting', 'Before next transfusion', 'After 3 months', 'Bring report next visit', 'Urgent'];
  /** The medicine row being edited, so its quick chips can be shown. */
  readonly activeMed = signal<string | null>(null);
  /** Text typed in the active medicine name field (drives the drug search list). */
  readonly drugQuery = signal('');

  readonly clinical: ClinicalField[] = [
    { key: 'complaints', label: 'Chief complaints', placeholder: 'Fever for 3 days, cough…', rows: 2 },
    { key: 'history', label: 'History', placeholder: 'Past illness, current drugs, transfusions…', rows: 2 },
    { key: 'examination', label: 'On examination', placeholder: 'Pallor +, liver 2 cm…', rows: 2 },
    { key: 'diagnosis', label: 'Diagnosis', placeholder: 'Provisional / final diagnosis', rows: 1 },
  ];

  readonly calcAge = computed(() => {
    const rx = this.store.rx();
    const a = rx.patient.dob ? ageOn(rx.patient.dob, rx.date) : null;
    return a ? formatAge(a) : '';
  });
  readonly dobInvalid = computed(() => {
    const rx = this.store.rx();
    return !!rx.patient.dob && !ageOn(rx.patient.dob, rx.date);
  });
  readonly months = computed(() => ageInMonths(this.store.rx().patient, this.store.rx().date));
  readonly showOfc = computed(() => {
    const m = this.months();
    return m == null || m < 36 || !!this.store.rx().vitals.ofcCm;
  });
  readonly bmi = computed(() => bmi(num(this.store.rx().vitals.weightKg), num(this.store.rx().vitals.heightCm)));
  readonly bsa = computed(() => bsa(num(this.store.rx().vitals.weightKg), num(this.store.rx().vitals.heightCm)));
  readonly vitalWarnings = computed(() => vitalWarnings(this.store.rx().vitals));
  readonly warnings = computed(() => {
    const rx = this.store.rx();
    return checkPrescription(rx.medicines, rx.allergies);
  });
  readonly warnedMeds = computed(() => new Set(this.warnings().flatMap((w) => w.medIds)));
  readonly drugOptions = computed(() => {
    const q = this.drugQuery();
    const db = this.drugs.search(q, 15).map((d) => ({ value: d.label, label: `${d.generic}${d.company ? ` · ${d.company}` : ''}${d.custom ? ' · my list' : ''}` }));
    const qn = q.toLowerCase();
    const mine = this.store.drugSuggestions().filter((s) => !qn || s.toLowerCase().includes(qn)).slice(0, 15)
      .map((value) => ({ value, label: 'used before' }));
    const seen = new Set<string>();
    return [...mine.slice(0, 5), ...db, ...mine.slice(5)].filter((o) => !seen.has(o.value) && seen.add(o.value)).slice(0, 25);
  });

  setPatient(key: keyof Patient, event: Event): void {
    const v = valueOf(event);
    if (key === 'sex') this.store.setPatient('sex', v as Sex);
    else this.store.setPatient(key, v);
  }

  setVital(key: Exclude<keyof Vitals, 'tempUnit'>, event: Event): void {
    this.store.setVital(key, valueOf(event));
  }

  setField(key: TextField, event: Event): void {
    this.store.setField(key, valueOf(event));
  }

  update(m: Medicine, key: 'name' | 'generic' | 'qty' | 'dose' | 'timing' | 'duration' | 'note', value: string): void {
    this.store.updateMedicine(m.id, { [key]: value });
  }

  setUnit(m: Medicine, event: Event): void {
    this.store.updateMedicine(m.id, { unit: valueOf(event) as DoseUnit });
  }

  setRoute(m: Medicine, event: Event): void {
    this.store.updateMedicine(m.id, { route: valueOf(event) as Route });
  }

  /** Typing a medicine name: search the drug list; picking an exact entry fills generic, unit and route. */
  onMedName(m: Medicine, event: Event): void {
    const name = valueOf(event);
    this.drugQuery.set(name);
    const hit = this.drugs.find(name);
    const patch: Partial<Medicine> = { name };
    if (hit) {
      patch.generic = hit.generic;
      const d = defaultsForForm(hit.form);
      if (!m.unit) patch.unit = d.unit;
      if (!m.route) patch.route = d.route;
    }
    this.store.updateMedicine(m.id, patch);
  }

  onMedFocus(m: Medicine): void {
    this.activeMed.set(m.id);
    this.drugQuery.set(m.name);
    void this.drugs.load();
  }

  isInDb(m: Medicine): boolean {
    return !!this.drugs.find(m.name);
  }

  saveToMyDrugs(m: Medicine): void {
    const form = /^(\w+)\./.exec(m.name)?.[1] ?? '';
    const forms: Record<string, string> = { Tab: 'Tablet', Cap: 'Capsule', Syr: 'Syrup', Susp: 'Suspension', Inj: 'Injection', Inh: 'Inhaler', Supp: 'Suppository', Neb: 'Nebuliser Solution' };
    this.drugs.addCustom({ brand: m.name.replace(/^\w+\.\s*/, ''), generic: m.generic, strength: '', form: forms[form] ?? '', company: '' });
  }

  doseRef(m: Medicine) {
    const strength = /(\d+(?:\.\d+)?\s*(?:mg|mcg|g)(?:\s*\/\s*\d*(?:\.\d+)?\s*ml)?)/i.exec(m.name)?.[1] ?? '';
    return doseReference(m.generic, strength, this.store.rx().vitals.weightKg, this.months());
  }

  bn(chip: string): string | undefined {
    return BN_PHRASES[chip];
  }

  /**
   * Add a medicine (optionally pre-filled) and put the cursor in it.
   * An empty trailing row is reused, and focus moves synchronously so fast
   * typists never lose keystrokes.
   */
  add(name = ''): void {
    const meds = this.store.rx().medicines;
    const last = meds[meds.length - 1];
    let med = last && !name && !last.name && !last.dose && !last.timing && !last.duration ? last : null;
    med ??= this.store.addMedicine(name);
    this.activeMed.set(med.id);
    this.cdr.detectChanges();
    document.getElementById(name ? `med-dose-${med.id}` : `med-name-${med.id}`)?.focus();
  }

  addInvestigation(name = ''): void {
    const rx = this.store.rx();
    if (name && rx.investigations.some((i) => i.name.toLowerCase() === name.toLowerCase())) return;
    const empty = rx.investigations.find((i) => !i.name.trim());
    if (empty && name) {
      this.store.updateInvestigation(empty.id, { name });
      return;
    }
    const inv = this.store.addInvestigation(name);
    this.cdr.detectChanges();
    if (!name) document.getElementById(`inv-name-${inv.id}`)?.focus();
  }

  /** Enter in a medicine field jumps to the next field instead of submitting. */
  next(event: Event, nextId: string): void {
    event.preventDefault();
    document.getElementById(nextId)?.focus();
  }

  setFollowUpDays(days: number): void {
    const base = this.store.rx().date ? new Date(`${this.store.rx().date}T00:00:00`) : new Date();
    base.setDate(base.getDate() + days);
    this.store.setField('followUp', `After ${days} days`);
    this.store.setField('nextVisit', isoDate(base));
  }
}
