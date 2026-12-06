import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { BackupData, BackupSummary } from '../../core/backup';
import { DataService } from '../../core/data.service';
import { DrugEntry } from '../../core/drug-db';
import { DrugDbService } from '../../core/drug-db.service';
import { processImage } from '../../core/image';
import { verifyPayload, VerifyResult } from '../../core/qr';
import { RxStore } from '../../core/rx.store';
import { Align, DoctorProfile, Images } from '../../core/settings.model';
import { SettingsStore } from '../../core/settings.store';
import { STORAGE_BUDGET_BYTES, storageBytes } from '../../core/storage';
import { checked, valueOf } from '../editor/rx-editor.component';

export type SettingsTab = 'doctor' | 'print' | 'signature' | 'drugs' | 'data';

/** Doctor profile, print/language, signature & stamp, own drug list, backup & verification. */
@Component({
  selector: 'app-settings-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './settings-panel.component.html',
  host: { class: 'flex h-full flex-col' },
})
export class SettingsPanelComponent {
  readonly settings = inject(SettingsStore);
  readonly drugs = inject(DrugDbService);
  readonly data = inject(DataService);
  readonly rx = inject(RxStore);
  readonly closed = output<void>();
  readonly valueOf = valueOf;
  readonly checked = checked;

  readonly tabs: { id: SettingsTab; label: string }[] = [
    { id: 'doctor', label: 'Doctor' },
    { id: 'print', label: 'Print & language' },
    { id: 'signature', label: 'Signature & stamp' },
    { id: 'drugs', label: 'My drugs' },
    { id: 'data', label: 'Backup & verify' },
  ];
  readonly tab = signal<SettingsTab>('doctor');
  readonly doctorFields: { k: keyof DoctorProfile; l: string; ph: string }[] = [
    { k: 'name', l: 'Name', ph: 'Dr. Md. Example' },
    { k: 'degrees', l: 'Degrees', ph: 'MBBS, FCPS (Paediatrics)' },
    { k: 'designation', l: 'Designation', ph: 'Associate Professor' },
    { k: 'department', l: 'Department', ph: 'Department of Paediatrics' },
    { k: 'bmdcReg', l: 'BMDC reg. no.', ph: 'A-12345' },
    { k: 'phone', l: 'Phone (optional)', ph: '' },
  ];

  setDoctor(k: keyof DoctorProfile, event: Event): void {
    this.settings.patchDoctor({ [k]: valueOf(event) });
  }

  setFlag(k: 'bnDigits' | 'showGeneric' | 'nextVisitInFooter' | 'qr', event: Event): void {
    this.settings.patchPrint({ [k]: checked(event) });
  }

  // ---- Images ----
  readonly imageError = signal<string | null>(null);
  readonly imageBusy = signal(false);
  readonly removeWhite = signal(true);

  async upload(kind: keyof Images, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.imageBusy.set(true);
    this.imageError.set(null);
    try {
      const img = await processImage(file, { maxPx: kind === 'signature' ? 600 : 500, removeWhite: this.removeWhite() });
      const prev = this.settings.images()[kind];
      const err = this.settings.setImage(kind, {
        dataUrl: img.dataUrl, aspect: img.height / img.width, enabled: true,
        widthMm: prev?.widthMm ?? (kind === 'signature' ? 35 : 28), align: prev?.align ?? (kind === 'signature' ? 'right' : 'left'),
      });
      this.imageError.set(err);
    } catch (e) {
      this.imageError.set(e instanceof Error ? e.message : 'Could not read that image.');
    } finally {
      this.imageBusy.set(false);
    }
  }

  setImageWidth(kind: keyof Images, event: Event): void {
    const n = Number.parseFloat(valueOf(event));
    if (Number.isFinite(n)) this.settings.patchImage(kind, { widthMm: Math.max(10, Math.min(80, n)) });
  }

  setImageAlign(kind: keyof Images, align: Align): void {
    this.settings.patchImage(kind, { align });
  }

  imageKb(dataUrl: string): number {
    return Math.round((dataUrl.length * 0.75) / 1024);
  }

  // ---- Drugs ----
  readonly newDrug = signal<DrugEntry>({ brand: '', generic: '', strength: '', form: '', company: '' });
  patchDrug(k: keyof DrugEntry, event: Event): void {
    this.newDrug.update((d) => ({ ...d, [k]: valueOf(event) }));
  }
  addDrug(): void {
    const d = this.newDrug();
    if (!d.brand.trim() || !d.generic.trim()) return;
    this.drugs.addCustom(d);
    this.newDrug.set({ brand: '', generic: '', strength: '', form: '', company: '' });
  }

  // ---- Backup ----
  readonly storageUsed = signal(storageBytes());
  readonly storagePct = computed(() => Math.min(100, Math.round((this.storageUsed() / STORAGE_BUDGET_BYTES) * 100)));
  readonly exported = signal<string | null>(null);
  readonly importErrors = signal<string[]>([]);
  readonly importWarnings = signal<string[]>([]);
  readonly pending = signal<{ data: BackupData; summary: BackupSummary } | null>(null);
  readonly importDone = signal<string | null>(null);

  exportBackup(): void {
    this.exported.set(this.data.download());
  }

  async chooseFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.importErrors.set([]);
    this.importWarnings.set([]);
    this.importDone.set(null);
    this.pending.set(null);
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      this.importErrors.set(['That file is too large to be a backup.']);
      return;
    }
    const res = this.data.validate(await file.text());
    if (!res.ok) {
      this.importErrors.set(res.errors);
      return;
    }
    this.importWarnings.set(res.warnings);
    this.pending.set({ data: res.data, summary: res.summary });
  }

  applyImport(mode: 'merge' | 'replace'): void {
    const p = this.pending();
    if (!p) return;
    this.data.apply(p.data, mode);
    this.pending.set(null);
    this.importDone.set(mode === 'merge' ? 'Backup merged into your data.' : 'Your data was replaced with the backup.');
    this.storageUsed.set(storageBytes());
  }

  // ---- QR verification ----
  readonly verifyText = signal('');
  readonly verifyResult = signal<VerifyResult | null>(null);
  async verify(): Promise<void> {
    const all = [this.rx.rx(), ...this.rx.history()];
    this.verifyResult.set(await verifyPayload(this.verifyText(), all, this.settings.doctor().bmdcReg));
  }
}
