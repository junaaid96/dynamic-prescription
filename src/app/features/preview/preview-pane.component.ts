import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild,
} from '@angular/core';
import { PadStore } from '../../core/pad.store';
import { RxStore } from '../../core/rx.store';
import { mmToPx } from '../../core/units';
import { PadSheetComponent, SheetLayout } from '../sheet/pad-sheet.component';

export type ZoomMode = 'fit' | 'actual';

/** Gap between pages on screen (matches .rx-pages > .rx-sheet + .rx-sheet). */
const PAGE_GAP_PX = 24;

/** Live, to-scale preview of every page of the active pad, with zoom. */
@Component({
  selector: 'app-preview-pane',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PadSheetComponent],
  template: `
    @let pad = pads.active();
    <div class="flex flex-wrap items-center justify-between gap-2 px-1 pb-2">
      <div class="seg" role="group" aria-label="Preview zoom">
        <button type="button" [class.seg-on]="zoom() === 'fit'" [attr.aria-pressed]="zoom() === 'fit'" (click)="zoom.set('fit')">Fit</button>
        <button type="button" [class.seg-on]="zoom() === 'actual'" [attr.aria-pressed]="zoom() === 'actual'" (click)="zoom.set('actual')"
                title="Real size on a standard 96 dpi screen">Actual size</button>
      </div>
      <span class="text-xs text-muted-foreground" aria-live="polite">
        {{ pad.widthMm }} × {{ pad.heightMm }} mm · {{ layout().pages }} {{ layout().pages === 1 ? 'page' : 'pages' }} · {{ percent() }}%
      </span>
    </div>
    @if (layout().pages > 1) {
      <p role="status" class="note-info mb-2">
        The prescription continues on {{ layout().pages }} pages; the header and patient line repeat on each.
        @if (pad.fontPt > 7) { <button type="button" class="ml-1 underline" (click)="shrink()">Fit more per page ({{ pad.fontPt }} → {{ pad.fontPt - 0.5 }} pt)</button> }
      </p>
    }
    @if (layout().oversized) {
      <p role="alert" class="note-warn mb-2">One section is longer than a whole page and will be cut. Split it into shorter lines.</p>
    }
    <div #frame class="min-h-0 flex-1 overflow-auto rounded-xl bg-muted p-4">
      <div class="mx-auto" [style.width.px]="pxWidth() * scale()" [style.height.px]="totalHeight() * scale()">
        <div class="origin-top-left" [style.transform]="'scale(' + scale() + ')'" [style.width.px]="pxWidth()">
          <app-pad-sheet class="rx-preview" [pad]="pad" [rx]="rx.rx()" (layout)="layout.set($event)" />
        </div>
      </div>
    </div>
  `,
  host: { class: 'flex min-h-0 flex-col' },
})
export class PreviewPaneComponent {
  readonly pads = inject(PadStore);
  readonly rx = inject(RxStore);
  readonly zoom = signal<ZoomMode>('fit');
  readonly layout = signal<SheetLayout>({ pages: 1, oversized: false });
  private readonly frameWidth = signal(600);
  private readonly frame = viewChild<ElementRef<HTMLElement>>('frame');

  readonly pxWidth = computed(() => mmToPx(this.pads.active().widthMm));
  readonly pxHeight = computed(() => mmToPx(this.pads.active().heightMm));
  readonly totalHeight = computed(() => this.pxHeight() * this.layout().pages + PAGE_GAP_PX * (this.layout().pages - 1));
  readonly scale = computed(() =>
    this.zoom() === 'actual' ? 1 : Math.min(1.25, Math.max(0.2, (this.frameWidth() - 32) / this.pxWidth())),
  );
  readonly percent = computed(() => Math.round(this.scale() * 100));

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.frame()?.nativeElement;
      if (!el || typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(([entry]) => this.frameWidth.set(entry.contentRect.width + 32));
      ro.observe(el);
      destroyRef.onDestroy(() => ro.disconnect());
    });
  }

  shrink(): void {
    const pt = this.pads.active().fontPt;
    if (pt > 7) this.pads.patchActive({ fontPt: pt - 0.5 });
  }
}
