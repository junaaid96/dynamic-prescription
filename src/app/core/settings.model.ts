import type { PrintLang } from './i18n';
import { RxCounter, randomPrefix } from './rx-number';

/** The doctor, independent of any pad. Auto-fills letterheads and the signature block. */
export interface DoctorProfile {
  name: string;
  degrees: string;
  designation: string;
  department: string;
  /** BMDC registration number. */
  bmdcReg: string;
  phone: string;
}

export interface PrintOptions {
  lang: PrintLang;
  /** Use Bangla digits (০১২…) for dates, doses, vitals and page numbers when printing in Bangla. */
  bnDigits: boolean;
  /** Print the generic name under brand names (WHO good-prescribing). */
  showGeneric: boolean;
  /** Print the next-visit date in the footer band. */
  nextVisitInFooter: boolean;
  /** Print a verification QR code on the last page. */
  qr: boolean;
  /** On pre-printed pads, still print the doctor's name / reg. no. under the signature. */
  doctorOnPreprinted: boolean;
}

export type Align = 'left' | 'center' | 'right';

export interface ImageAsset {
  dataUrl: string;
  /** Printed width in mm (height follows the aspect ratio). */
  widthMm: number;
  align: Align;
  enabled: boolean;
  /** height / width of the stored image, so the printed size is known before it loads. */
  aspect: number;
}

export interface Images { signature: ImageAsset | null; stamp: ImageAsset | null }

export interface Settings {
  doctor: DoctorProfile;
  print: PrintOptions;
  counter: RxCounter;
}

export function emptyDoctor(): DoctorProfile {
  return { name: '', degrees: '', designation: '', department: '', bmdcReg: '', phone: '' };
}

export function defaultSettings(): Settings {
  return {
    doctor: emptyDoctor(),
    print: { lang: 'en', bnDigits: true, showGeneric: true, nextVisitInFooter: true, qr: false, doctorOnPreprinted: true },
    counter: { prefix: randomPrefix(), day: '', seq: 0 },
  };
}

export function normalizeSettings(x: unknown): Settings {
  const d = defaultSettings();
  const s = (x ?? {}) as Partial<Settings>;
  return {
    doctor: { ...d.doctor, ...pickStrings(s.doctor) },
    print: { ...d.print, ...(typeof s.print === 'object' && s.print ? s.print : {}) },
    counter: s.counter && typeof s.counter.prefix === 'string' && typeof s.counter.seq === 'number'
      ? { prefix: s.counter.prefix, day: String(s.counter.day ?? ''), seq: s.counter.seq } : d.counter,
  };
}

export function normalizeImages(x: unknown): Images {
  const s = (x ?? {}) as Partial<Images>;
  const ok = (a: unknown): ImageAsset | null => {
    const i = a as ImageAsset;
    return i && typeof i.dataUrl === 'string' && i.dataUrl.startsWith('data:image/')
      ? { dataUrl: i.dataUrl, widthMm: Number(i.widthMm) || 35, align: (['left', 'center', 'right'] as const).includes(i.align) ? i.align : 'right', enabled: i.enabled !== false, aspect: Number(i.aspect) > 0 ? Number(i.aspect) : 0.4 }
      : null;
  };
  return { signature: ok(s.signature), stamp: ok(s.stamp) };
}

function pickStrings(o: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (typeof v === 'string') out[k] = v;
  return out;
}
