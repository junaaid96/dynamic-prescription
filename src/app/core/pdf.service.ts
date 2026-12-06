import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import type { PadProfile } from './pad.model';

/**
 * One-click PDF at the pad's exact size. Each printed page is rendered by the
 * browser itself (html-to-image, so Bangla shaping and fonts are exact) at
 * ~240 dpi and placed full-bleed on a PDF page of the pad's size (jsPDF).
 * Both libraries are lazy-loaded on first use.
 */
@Injectable({ providedIn: 'root' })
export class PdfService {
  private readonly doc = inject(DOCUMENT);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  async export(pad: PadProfile, fileName: string): Promise<Blob | null> {
    this.busy.set(true);
    this.error.set(null);
    const root = this.doc.querySelector<HTMLElement>('.print-root');
    try {
      const sheets = Array.from(root?.querySelectorAll<HTMLElement>('.rx-pages > .rx-sheet') ?? []);
      if (!root || !sheets.length) throw new Error('Nothing to export yet.');
      const [{ toCanvas }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
      await this.doc.fonts?.ready;
      root.classList.add('capturing');
      const landscape = pad.widthMm > pad.heightMm;
      const pdf = new jsPDF({ unit: 'mm', format: [pad.widthMm, pad.heightMm], orientation: landscape ? 'landscape' : 'portrait', compress: true });
      for (let i = 0; i < sheets.length; i++) {
        const canvas = await toCanvas(sheets[i], { pixelRatio: 2.5, backgroundColor: '#ffffff', cacheBust: false });
        if (i > 0) pdf.addPage([pad.widthMm, pad.heightMm], landscape ? 'landscape' : 'portrait');
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pad.widthMm, pad.heightMm, undefined, 'FAST');
      }
      pdf.setProperties({ title: fileName.replace(/\.pdf$/, ''), creator: 'Prescription Pad' });
      const blob = pdf.output('blob');
      this.download(blob, fileName);
      return blob;
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'PDF export failed.');
      return null;
    } finally {
      root?.classList.remove('capturing');
      this.busy.set(false);
    }
  }

  private download(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob);
    const a = this.doc.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    this.doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

/** "Rx-K7Q-261207-003-Jaira-Hoorain.pdf" */
export function pdfFileName(rxNo: string, patient: string): string {
  const slug = (patient || 'patient').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'patient';
  return `Rx-${rxNo || 'draft'}-${slug}.pdf`;
}
