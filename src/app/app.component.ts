import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { PadProfile } from './core/pad.model';
import { PadStore } from './core/pad.store';
import { PdfService, pdfFileName } from './core/pdf.service';
import { PrintService } from './core/print.service';
import { storageProblem } from './core/storage';
import { RxStore } from './core/rx.store';
import { ThemeService } from './core/theme.service';
import { RxEditorComponent, valueOf } from './features/editor/rx-editor.component';
import { LibraryPanelComponent } from './features/library/library-panel.component';
import { PadSetupComponent } from './features/pad-setup/pad-setup.component';
import { PreviewPaneComponent } from './features/preview/preview-pane.component';
import { CalibrationSheetComponent } from './features/sheet/calibration-sheet.component';
import { PadSheetComponent } from './features/sheet/pad-sheet.component';
import { SettingsPanelComponent } from './features/settings/settings-panel.component';

type Panel = null | 'setup' | 'library' | 'help' | 'settings';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxEditorComponent, PreviewPaneComponent, PadSetupComponent, LibraryPanelComponent,
    PadSheetComponent, CalibrationSheetComponent, SettingsPanelComponent,
  ],
  templateUrl: './app.component.html',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class AppComponent {
  readonly pads = inject(PadStore);
  readonly rx = inject(RxStore);
  readonly theme = inject(ThemeService);
  readonly printer = inject(PrintService);
  readonly pdf = inject(PdfService);
  readonly storageProblem = storageProblem;

  readonly panel = signal<Panel>(null);
  /** Pad passed to the setup wizard (null = new pad). */
  readonly editing = signal<PadProfile | null>(null);
  /** Small screens show one pane at a time. */
  readonly mobileView = signal<'write' | 'preview'>('write');
  readonly printPad = computed(() =>
    this.printer.mode() === 'calibration' ? (this.printer.pad() ?? this.pads.active()) : this.pads.active());
  readonly savedLabel = computed(() => {
    const t = this.rx.lastSaved();
    return t ? `Draft saved ${new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}` : '';
  });
  readonly shortcuts = [
    ['Ctrl / ⌘ + P', 'Print prescription'],
    ['Ctrl / ⌘ + Enter', 'Add medicine'],
    ['Enter (in a medicine)', 'Next field; on duration adds a new row'],
    ['Alt + N', 'New prescription'],
    ['Alt + L', 'Templates & recent'],
    ['Alt + S', 'Pad setup'],
    ['Alt + ,', 'Settings (doctor, print, backup)'],
    ['Alt + D', 'Toggle dark mode'],
    ['Esc', 'Close panel'],
  ];

  constructor() {
    // Keep the @page size in sync with the pad at all times, so even the browser's own
    // File → Print (not just our button) prints at the exact pad size.
    effect(() => this.printer.applyPageRule(this.printPad()));
  }

  openSetup(pad: PadProfile | null): void {
    this.editing.set(pad);
    this.panel.set('setup');
  }

  selectPad(event: Event): void {
    const id = valueOf(event);
    if (id === '__new') {
      (event.target as HTMLSelectElement).value = this.pads.active().id;
      this.openSetup(null);
    } else {
      this.pads.select(id);
    }
  }

  print(): void {
    this.printer.print(this.pads.active(), 'rx');
    this.rx.archive();
  }

  /** One-click PDF of every page at the pad's exact size. */
  async exportPdf(): Promise<void> {
    const pad = this.pads.active();
    this.printer.mode.set('rx');
    this.printer.pad.set(pad);
    const rx = this.rx.rx();
    // Let the print sheet render with the active pad before capturing it.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const blob = await this.pdf.export(pad, pdfFileName(rx.rxNo, rx.patient.name));
    if (blob) this.rx.archive();
  }

  newRx(): void {
    this.rx.newRx();
    this.mobileView.set('write');
    queueMicrotask(() => document.getElementById('patient-name')?.focus());
  }

  onKey(e: KeyboardEvent): void {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (e.key === 'Escape' && this.panel()) {
      this.panel.set(null);
    } else if (mod && key === 'p') {
      e.preventDefault();
      this.print();
    } else if (mod && e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('add-medicine')?.click();
    } else if (e.altKey && !mod) {
      const code = e.code; // Alt changes e.key on macOS, so use the physical key.
      const actions: Record<string, () => void> = {
        KeyN: () => this.newRx(),
        KeyL: () => this.panel.set('library'),
        KeyS: () => this.openSetup(this.pads.active()),
        KeyD: () => this.theme.toggle(),
        Comma: () => this.panel.set('settings'),
      };
      if (actions[code]) {
        e.preventDefault();
        actions[code]();
      }
    } else if (e.key === '?' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
      this.panel.set('help');
    }
  }
}
