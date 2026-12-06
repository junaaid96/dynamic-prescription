import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, effect, inject, input, output,
  signal, viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { displayAge } from '../../core/clinical';
import { formatDate, toBnDigits } from '../../core/i18n';
import { PadProfile, padGeometry } from '../../core/pad.model';
import { paginate } from '../../core/pagination';
import { qrPayload, qrSvgPath } from '../../core/qr';
import { Block, buildBlocks } from '../../core/rx-layout';
import { Prescription } from '../../core/rx.model';
import { SettingsStore } from '../../core/settings.store';
import { mmToPx } from '../../core/units';

export interface SheetLayout { pages: number; oversized: boolean }
interface Page { index: number; side: Block[]; main: Block[] }

/** mm kept free at the bottom of the Rx column for the "continued" marker. */
const CONTINUE_RESERVE_MM = 4.5;
/** Vertical padding of each column (py-[2mm]). */
const COL_PAD_MM = 4;

/**
 * The printed prescription, drawn in real millimetres and split into as many
 * pages as the content needs. Header, patient line and footer repeat on every
 * page. The same component is used for the preview (with guides) and printing.
 */
@Component({
  selector: 'app-pad-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  templateUrl: './pad-sheet.component.html',
  host: { class: 'block' },
})
export class PadSheetComponent {
  readonly settings = inject(SettingsStore);
  readonly pad = input.required<PadProfile>();
  readonly rx = input.required<Prescription>();
  /** Show zone guides (screen only). */
  readonly guides = input(true);
  /** Limit the number of pages drawn (the setup wizard shows only page 1). */
  readonly maxPages = input<number | null>(null);
  /** Emits the page count and whether any single block is taller than a page. */
  readonly layout = output<SheetLayout>();

  readonly geo = computed(() => padGeometry(this.pad()));
  readonly t = this.settings.labels;
  readonly opts = this.settings.print;
  readonly showLetterhead = computed(() => !this.pad().preprinted);
  readonly sexLabel = computed(() => {
    const s = this.rx().patient.sex;
    const t = this.t();
    return s === 'M' ? t.male : s === 'F' ? t.female : s === 'O' ? t.other : '';
  });
  readonly ageLabel = computed(() => this.num(displayAge(this.rx().patient, this.rx().date, this.t().ageWords)));
  readonly dateLabel = computed(() => formatDate(this.rx().date, this.opts().lang, this.opts().bnDigits));
  readonly nextVisitLabel = computed(() => formatDate(this.rx().nextVisit, this.opts().lang, this.opts().bnDigits));
  readonly doctor = computed(() => {
    const d = this.settings.doctor();
    const l = this.pad().letterhead;
    if (!d.name.trim()) return { name: l.doctorName, degrees: l.qualifications, designation: l.specialty, reg: l.registration, fromProfile: false };
    return {
      name: d.name, degrees: d.degrees,
      designation: [d.designation, d.department].filter((s) => s.trim()).join(', '),
      reg: d.bmdcReg.trim() ? `${this.t().reg} ${d.bmdcReg.trim()}` : '', fromProfile: true,
    };
  });
  readonly showDoctorUnderSignature = computed(() =>
    this.settings.hasDoctor() && (!this.pad().preprinted || this.opts().doctorOnPreprinted));
  readonly showFooterNextVisit = computed(() => !!this.rx().nextVisit && this.opts().nextVisitInFooter && !this.pad().preprinted);
  readonly images = this.settings.images;

  readonly blocks = computed(() => buildBlocks({
    rx: this.rx(), labels: this.t(), print: this.opts(), hasSideColumn: !!this.geo().sideColumn, preprinted: this.pad().preprinted,
  }));

  /** Measured block heights (CSS px) by block id, plus the patient band height. */
  private readonly heights = signal<{ map: Record<string, number>; band: number } | null>(null);
  private readonly fontTick = signal(0);

  readonly pagination = computed(() => {
    const { side, main } = this.blocks();
    const h = this.heights();
    const g = this.geo();
    const bodyPx = mmToPx(g.body.height) - (h?.band ?? 0) - mmToPx(COL_PAD_MM) - 2;
    const hOf = (b: Block) => h?.map[b.id] ?? 0;
    const kw = (b: Block) => 'keepWithNext' in b && b.keepWithNext;
    return paginate([
      { blocks: side.map((b) => ({ height: hOf(b), keepWithNext: kw(b) })), capacity: bodyPx },
      { blocks: main.map((b) => ({ height: hOf(b), keepWithNext: kw(b) })), capacity: bodyPx - mmToPx(CONTINUE_RESERVE_MM) },
    ]);
  });

  readonly pages = computed<Page[]>(() => {
    const { side, main } = this.blocks();
    const p = this.pagination();
    const count = this.maxPages() ? Math.min(p.pageCount, this.maxPages()!) : p.pageCount;
    return Array.from({ length: count }, (_, index) => ({
      index,
      side: side.filter((_, i) => (p.columns[0][i] ?? 0) === index),
      main: main.filter((_, i) => (p.columns[1][i] ?? 0) === index),
    }));
  });
  readonly pageCount = computed(() => this.pagination().pageCount);

  /** QR verification code (optional). */
  readonly qr = signal<{ size: number; d: string; payload: string } | null>(null);

  /** Print correction from calibration + feed offset. */
  readonly transform = computed(() => {
    const p = this.pad();
    const parts: string[] = [];
    if (p.offsetX || p.offsetY) parts.push(`translate(${p.offsetX}mm, ${p.offsetY}mm)`);
    if (p.scale && p.scale !== 1) parts.push(`scale(${p.scale})`);
    return parts.join(' ') || null;
  });

  private readonly measureEl = viewChild<ElementRef<HTMLElement>>('measure');

  constructor() {
    const destroyRef = inject(DestroyRef);
    const fonts = (globalThis.document as Document | undefined)?.fonts;
    if (fonts?.addEventListener) {
      const bump = () => this.fontTick.update((n) => n + 1);
      fonts.addEventListener('loadingdone', bump);
      fonts.ready?.then(bump).catch(() => undefined);
      destroyRef.onDestroy(() => fonts.removeEventListener('loadingdone', bump));
    }

    afterRenderEffect({
      read: () => {
        this.blocks();
        this.pad();
        this.fontTick();
        this.images();
        this.qr();
        const root = this.measureEl()?.nativeElement;
        // Skip while the measuring layer is not laid out (e.g. print media, where it is display:none).
        if (!root || root.getClientRects().length === 0) return;
        const map: Record<string, number> = {};
        root.querySelectorAll<HTMLElement>('[data-bid]').forEach((el) => (map[el.dataset['bid']!] = el.offsetHeight));
        const band = root.querySelector<HTMLElement>('[data-band]')?.offsetHeight ?? 0;
        const prev = this.heights();
        if (!prev || prev.band !== band || JSON.stringify(prev.map) !== JSON.stringify(map)) this.heights.set({ map, band });
      },
    });

    effect(() => {
      const p = this.pagination();
      this.layout.emit({ pages: p.pageCount, oversized: p.oversized > 0 });
    });

    effect((onCleanup) => {
      const enabled = this.opts().qr;
      const rx = this.rx();
      const reg = this.settings.doctor().bmdcReg;
      if (!enabled) {
        this.qr.set(null);
        return;
      }
      let cancelled = false;
      onCleanup(() => (cancelled = true));
      qrPayload(rx, reg)
        .then(async (payload) => ({ payload, ...(await qrSvgPath(payload)) }))
        .then((q) => !cancelled && this.qr.set(q))
        .catch(() => !cancelled && this.qr.set(null));
    });
  }

  /** Apply Bangla digits when printing in Bangla. */
  num(s: string): string {
    const o = this.opts();
    return o.lang === 'bn' && o.bnDigits ? toBnDigits(s) : s;
  }

  pageLabel(i: number): string {
    return this.t().page(this.num(String(i + 1)), this.num(String(this.pageCount())));
  }

  imgHeight(widthMm: number, aspect: number | undefined): number {
    return widthMm * (aspect && aspect > 0 ? aspect : 0.4);
  }
}
