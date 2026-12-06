import { Injectable, computed, effect, signal } from '@angular/core';
import { LABELS } from './i18n';
import { bumpPastExisting, cleanPrefix, nextRxNumber } from './rx-number';
import {
  DoctorProfile, ImageAsset, Images, PrintOptions, Settings, normalizeImages, normalizeSettings,
} from './settings.model';
import { readJson, tryWriteJson, writeJson } from './storage';

export const SETTINGS_KEY = 'rx.settings.v3';
export const IMAGES_KEY = 'rx.images.v3';

/** Doctor profile, print options, Rx numbering and signature/stamp images. */
@Injectable({ providedIn: 'root' })
export class SettingsStore {
  readonly settings = signal<Settings>(normalizeSettings(readJson(SETTINGS_KEY, null)));
  readonly images = signal<Images>(normalizeImages(readJson(IMAGES_KEY, null)));

  readonly doctor = computed(() => this.settings().doctor);
  readonly print = computed(() => this.settings().print);
  readonly labels = computed(() => LABELS[this.print().lang]);
  readonly hasDoctor = computed(() => !!this.doctor().name.trim());

  constructor() {
    effect(() => writeJson(SETTINGS_KEY, this.settings()));
  }

  patchDoctor(patch: Partial<DoctorProfile>): void {
    this.settings.update((s) => ({ ...s, doctor: { ...s.doctor, ...patch } }));
  }

  patchPrint(patch: Partial<PrintOptions>): void {
    this.settings.update((s) => ({ ...s, print: { ...s.print, ...patch } }));
  }

  setPrefix(prefix: string): void {
    const p = cleanPrefix(prefix);
    if (p) this.settings.update((s) => ({ ...s, counter: { ...s.counter, prefix: p } }));
  }

  /** Issue the next prescription number for a date. */
  issueRxNo(isoDate: string, alreadyUsed: string[] = []): string {
    const base = bumpPastExisting(this.settings().counter, alreadyUsed);
    const { rxNo, counter } = nextRxNumber(base, isoDate);
    this.settings.update((s) => ({ ...s, counter }));
    return rxNo;
  }

  /**
   * Store or clear an image. Returns an error message when the browser has no
   * room for it (the previous image is kept in that case).
   */
  setImage(kind: keyof Images, asset: ImageAsset | null): string | null {
    const next = { ...this.images(), [kind]: asset };
    const res = tryWriteJson(IMAGES_KEY, next);
    if (!res.ok) {
      return res.reason === 'quota'
        ? 'Not enough browser storage for this image. Try a smaller image, or export a backup and clear old history.'
        : 'Browser storage is unavailable, so the image cannot be saved.';
    }
    this.images.set(next);
    return null;
  }

  patchImage(kind: keyof Images, patch: Partial<ImageAsset>): void {
    const cur = this.images()[kind];
    if (cur) this.setImage(kind, { ...cur, ...patch });
  }

  /** Used by backup import. */
  replace(settings: Settings, images: Images): void {
    this.settings.set(normalizeSettings(settings));
    const err = this.setImage('signature', normalizeImages(images).signature);
    if (!err) this.setImage('stamp', normalizeImages(images).stamp);
  }
}
