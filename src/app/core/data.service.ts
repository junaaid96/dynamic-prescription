import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { BackupData, BackupFile, makeBackup, mergeBackup, validateBackup, ValidationResult } from './backup';
import { DrugDbService } from './drug-db.service';
import { PadStore } from './pad.store';
import { RxStore } from './rx.store';
import { SettingsStore } from './settings.store';

/** Export / import of everything the app keeps in this browser. */
@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly doc = inject(DOCUMENT);
  private readonly pads = inject(PadStore);
  private readonly rx = inject(RxStore);
  private readonly settings = inject(SettingsStore);
  private readonly drugs = inject(DrugDbService);

  collect(): BackupData {
    return structuredClone({
      pads: this.pads.snapshot(),
      draft: this.rx.rx(),
      history: this.rx.history(),
      templates: this.rx.templates(),
      usage: this.rx.usage(),
      settings: this.settings.settings(),
      images: this.settings.images(),
      customDrugs: this.drugs.custom(),
    });
  }

  backup(): BackupFile {
    return makeBackup(this.collect(), this.rx.schemaVersion);
  }

  download(): string {
    const file = this.backup();
    const name = `prescription-pad-backup-${file.exportedAt.slice(0, 10)}.json`;
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }));
    const a = this.doc.createElement('a');
    a.href = url;
    a.download = name;
    this.doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return name;
  }

  validate(text: string): ValidationResult {
    return validateBackup(text);
  }

  apply(incoming: BackupData, mode: 'merge' | 'replace'): void {
    const data = mode === 'merge' ? mergeBackup(this.collect(), incoming) : incoming;
    if (data.pads.pads.length) this.pads.replaceAll(data.pads);
    this.rx.replaceAll({ draft: data.draft, history: data.history, templates: data.templates, usage: data.usage });
    this.settings.replace(data.settings, data.images);
    this.drugs.custom.set(data.customDrugs);
  }
}
