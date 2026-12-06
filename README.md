# Prescription Pad (dynamic-prescription)

**Write a prescription in under a minute and print it exactly onto your own pad.**

[![Live demo](https://img.shields.io/badge/demo-dynamic--prescription.vercel.app-0f766e)](https://dynamic-prescription.vercel.app)
[![CI](https://github.com/junaaid96/dynamic-prescription/actions/workflows/ci.yml/badge.svg)](https://github.com/junaaid96/dynamic-prescription/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Angular](https://img.shields.io/badge/Angular-22-dd0031?logo=angular)](https://angular.dev)
[![Release](https://img.shields.io/github/v/release/junaaid96/dynamic-prescription)](https://github.com/junaaid96/dynamic-prescription/releases)

Prescription Pad is a free, open-source, local-first web app for doctors who write on their **own printed pads**. Some pads have the chamber letterhead already printed, others are plain paper, and they come in many sizes. You describe the pad once (size, header/footer zones, margins), calibrate it with a 100 mm test print, and from then on every prescription lands in the right place on the paper.

There is no backend and no account. Pads, drafts, templates and history are stored in the browser's `localStorage`, so **patient data never leaves the device**.

> Live demo: **https://dynamic-prescription.vercel.app** (all names in the screenshots are demo data)

![Editor with vitals, allergy and live print preview](docs/screenshots/1-editor-vitals-allergy.png)

## Features

**Pad setup wizard**
- Paper presets (A4, A5, B5, US Letter, Half Letter, Legal) or a custom size in mm, cm or inches, portrait or landscape. New pads default to **A4**; existing pads are never changed.
- Pre-printed letterhead (leave the header blank) or plain paper (print your own letterhead).
- Header/footer heights, margins, clinical-notes column width and text size, with a live to-scale preview.
- **Calibration print:** print 100 mm bars, measure them and enter the result; the app stores a scale factor plus X/Y offsets.
- Several pad profiles (for example "Chamber A5" and "Hospital A4"), switched from the toolbar.

**Doctor profile** (Settings → Doctor)
- Name, degrees, designation, department, BMDC registration and chamber details, kept separate from pads and used on every pad's letterhead and under the signature.
- Optional "print my name and registration under the signature" on pre-printed pads.

**Patient and clinical notes**
- Patient ID, sex and **date of birth**: age is worked out in years, months and days on the prescription date (you can still type an age by hand).
- **Vitals:** weight, height, auto **BMI** and **BSA** (Mosteller), temperature, BP, SpO₂, pulse, respiratory rate and OFC (shown for infants). Only filled values are printed; out-of-range values get a gentle hint.
- **Allergies** in a prominent field with an **NKDA** option, printed in the patient band.
- Chief complaints, history, examination, diagnosis, an **investigations list** (with optional instructions per test and quick chips), **other instructions** and advice.

**Fast, safer prescribing**
- **Brand ↔ generic drug database** (about 32,800 Bangladesh-registered products, loaded only when you first search), plus your own drugs (Settings → My drugs). Picking a brand fills in its generic name, form, dose unit and route.
- Drug autocomplete with **learned usual doses**.
- Dose **units and routes** (ml, tab, drop, puff, spray…; oral, nasal, inhaled, IV…), printed compactly, e.g. `5 ml — 1+1+1 — After meal — 3 days`.
- Per-medicine **note chips** ("Shake well", "Each nostril", "If fever > 100.4°F"…) plus free text.
- **Weight-based dose reference** for common paediatric drugs. It is reference only, says "doctor must confirm", and never fills anything in.
- **Warnings, never blocks:** the same ingredient prescribed twice (for example two paracetamol brands), a small curated list of important interactions, and allergy cross-checks.

**Printing, PDF and pages**
- The preview always shows the real pages at the pad's exact size.
- **Multi-page prescriptions:** long prescriptions continue onto more pages; the header, patient line and footer repeat on every page, with "Page X of Y". All pages are shown in the preview.
- Prints with an exact `@page` size (also when you use the browser's own Print menu).
- **One-click PDF** at the exact pad size (image-based, about 240 dpi).
- **Rx number** on every prescription (`<DEVICE>-<YYMMDD>-<NNN>`, collision-safe across devices) with the date.
- Optional **next-visit date** in the footer.
- **Signature and stamp** images (downscaled and compressed to stay within storage limits), with a size setting; the stamp can sit left, centre or right of the signature (the signature itself stays on the right).
- Optional **QR code** with a short payload (Rx number, date, patient initials, registration and a content fingerprint). It is honest about what it proves: scanning it in this app on the **same device** confirms the printed prescription matches the saved one. It is not a digital signature and does not prove who wrote it.

**Bangla**
- Labels, footer text, dates and (optionally) numerals in Bangla, switched in Settings → Print & language.
- A self-hosted Noto Sans Bengali font (Bengali subset only), so typed Bangla prints correctly offline.

**Reuse and data**
- Templates (order sets) and recent prescriptions (last 100), repeated in one click; draft auto-saved.
- **Backup and restore:** a versioned JSON export of pads, settings, templates, history and your drugs. Import validates the file and lets you **merge** or **replace**.
- Storage meter and a clear warning if the browser's storage is full.
- Keyboard shortcuts (`?` lists them); works on phones and tablets with Write/Preview tabs.

## Screenshots

All screenshots were taken on the live site with made-up demo data (a 2-year-old, 10.4 kg, with an allergy, seven medicines and eight investigations).

**Writing**

| Medicine units, routes, chips and the dose helper (a brand picked from the drug list fills the generic) | Duplicate-ingredient warning |
| --- | --- |
| ![Medicines with dose helper](docs/screenshots/2-medicines-dose-helper.png) | ![Warnings](docs/screenshots/3-warnings.png) |

| Your own drugs, added next to the 32,825-product database |
| --- |
| ![Drug database](docs/screenshots/4-drug-database.png) |

**A long prescription on two pages**

![Editor and a two-page preview](docs/screenshots/5-two-page-preview.png)

| Printed output on A5: header, patient line, allergy and footer repeat on page 2 | Printed output on A4, in Bangla |
| --- | --- |
| ![Two-page A5 print](docs/screenshots/15-print-two-pages-a5.png) | ![Bangla A4 print](docs/screenshots/6-bangla-print-a4.png) |

**Settings**

| Doctor profile | Signature and stamp |
| --- | --- |
| ![Doctor profile](docs/screenshots/7-doctor-profile.png) | ![Signature and stamp](docs/screenshots/8-signature-stamp.png) |
| **Language, QR and prescription numbers** | **QR verification (same device)** |
| ![Print and language](docs/screenshots/9-print-language-qr.png) | ![QR verify](docs/screenshots/10-qr-verify.png) |

| Backup, import (merge or replace) and QR check |
| --- |
| ![Backup and restore](docs/screenshots/11-backup-restore.png) |

**Pad setup**

| Paper size | Layout zones |
| --- | --- |
| ![Paper size](docs/screenshots/12-pad-setup.png) | ![Layout zones](docs/screenshots/13-layout-zones.png) |
| **Calibration print** | |
| ![Calibration](docs/screenshots/14-calibration.png) | |

## Tech stack

- **Angular 22** with standalone components, signals and zoneless change detection
- **TypeScript** (strict)
- **Tailwind CSS 3**
- **Vitest** through the Angular test builder (`ng test`)
- CSS `@page` printing, millimetre-based layout
- Deployed on **Vercel** as a static site

The initial bundle is about 348 kB (about 94 kB compressed). Heavier pieces load only when needed: the drug database (about 1.4 MB, about 285 kB compressed), PDF export (`html-to-image`, `jspdf`) and the QR encoder (`qrcode-generator`). The Bangla font comes from `@fontsource/noto-sans-bengali`.

## Getting started

Requirements: **Node.js 22.22+ or 24.15+** and npm 10.

```bash
git clone https://github.com/junaaid96/dynamic-prescription.git
cd dynamic-prescription
npm ci
npm start          # http://localhost:4200
```

### Environment variables

None. The app is fully client-side and needs no API keys, database or `.env` file.

### Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Dev server at `http://localhost:4200` |
| `npm run build` | Production build into `dist/` |
| `npm run watch` | Development build in watch mode |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | ESLint (TypeScript, templates and accessibility rules) |

### Deploy

Any static host works. On Vercel, import the repo; the Angular preset builds with `npm run build` and serves `dist/dynamic-prescription/browser`.

## Project structure

```
src/app/
├── core/                  # models, stores and pure helpers (with tests)
│   ├── pad.model.ts       # pad profile: size, zones, margins, calibration
│   ├── rx.model.ts        # prescription, patient, vitals, medicine models
│   ├── settings.*.ts      # doctor profile, print options, signature/stamp
│   ├── migrate.ts         # versioned storage migrations (never deletes old data)
│   ├── clinical.ts        # age from DOB, BMI, BSA, vitals
│   ├── rx-number.ts       # Rx numbering
│   ├── pagination.ts      # splitting a prescription into pages
│   ├── rx-layout.ts       # printable blocks
│   ├── drug-db*.ts        # brand ↔ generic database and search
│   ├── safety.ts          # duplicate ingredients, interactions, allergies
│   ├── dose-helper.ts     # weight-based dose reference
│   ├── i18n.ts            # English / Bangla labels and numerals
│   ├── backup.ts          # export/import validation and merge
│   ├── qr.ts              # QR payload and local verification
│   ├── pdf.service.ts     # one-click PDF
│   └── print.service.ts   # @page sizing and printing
├── features/
│   ├── editor/            # patient, vitals, notes, medicines, advice, follow-up
│   ├── preview/ sheet/    # to-scale paginated preview and printed sheet
│   ├── pad-setup/         # 4-step setup + calibration wizard
│   ├── settings/          # doctor, print & language, signature, my drugs, backup
│   └── library/           # templates and recent prescriptions
public/drugs/bd-dgda.v1.json  # packed drug database (see "Drug data")
docs/DESIGN.md             # research, personas and design decisions
```

## Printing tips

1. In the print dialog choose your pad's paper size, **Scale 100% / Actual size** and **Margins: None**.
2. Turn off browser headers and footers.
3. If the output is slightly off, run the calibration step again (Pad setup → Test & calibrate).
4. Or use **⬇ PDF** to get a PDF at the exact pad size and print that.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl/⌘ + P` | Print |
| `Ctrl/⌘ + Enter` | Add medicine |
| `Enter` (in a medicine) | Next field; on duration adds a new row |
| `Alt + N` | New prescription |
| `Alt + L` | Templates & recent |
| `Alt + S` | Pad setup |
| `Alt + ,` | Settings |
| `Esc` | Close panel |

## Privacy

Everything stays in your browser's `localStorage`. Clearing site data removes it, so use Settings → Backup regularly. This app is a writing and printing aid, not a medical record system. Its dose reference and warnings are limited aids: they are not complete and never replace clinical judgement.

## Data and upgrades

Stored data is versioned (`rx.schema`). On first load after an upgrade, older data is copied into the new format and the old keys are left untouched, so nothing is lost and you can still go back to an earlier version.

## Drug data

The brand ↔ generic list comes from the **Directorate General of Drug Administration (DGDA), Bangladesh** allopathic drug register, as compiled in **BDMedData** ([GitHub](https://github.com/sabsar42/Bangladesh-Medicine-Data-Analysis); described in *Scientific Data*, [doi:10.1038/s41597-026-08643-9](https://doi.org/10.1038/s41597-026-08643-9)). The dataset is released under **CC0 1.0** (the Kaggle mirror lists **CC BY 4.0**); either way we credit the DGDA and the BDMedData authors. We kept human-use products only, removed duplicates and packed it into `public/drugs/bd-dgda.v1.json`. Some brands are missing or out of date, so you can add your own in Settings → My drugs.

The interaction list in `src/app/core/safety.ts` is a small curated set of well-known, clinically important pairs. It is not exhaustive.

## Fonts

Bangla text uses **Noto Sans Bengali** (SIL Open Font License 1.1) via `@fontsource/noto-sans-bengali`, bundled with the app.

## Roadmap

See [docs/DESIGN.md](docs/DESIGN.md#next-ideas). Ideas: a text-based (selectable) PDF, server-side QR verification, a larger reviewed interaction set and more languages.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md), then open an issue or pull request. Release notes live in [CHANGELOG.md](CHANGELOG.md).

## Security

Please report vulnerabilities privately; see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © Md. Junaidul Islam
