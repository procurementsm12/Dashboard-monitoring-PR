# PR Monitoring Dashboard — Petrindo

Dashboard monitoring Purchase Requisition (PR) → Purchase Order (PO) untuk tim Procurement.
Dibangun dari logika **Laporan Distribusi PIC Procurement** (outstanding by item PR, outstanding PR,
workload, aging) yang disederhanakan dari Blueprint Mini ERP EQUIP agar mudah dipakai sehari-hari.

## Cara Pakai (tanpa instalasi)

1. Buka file **`dist/PR-Monitoring-Dashboard.html`** di browser (Chrome/Edge) — cukup double-click,
   tidak perlu server, internet, atau instalasi apa pun.
2. Pilih role:
   - **Staff Procurement** → pilih nama Anda → lihat dashboard PR pribadi.
   - **Kasi / Kabag / Kadep** → monitoring tim + reassignment + filter tanggal.
   - **Superadmin** → akses penuh + kelola data & pengaturan.
3. Muat data melalui menu **Sumber Data & Pengaturan** (atau tombol di layar awal):
   - File **All Company PR** (semua PR yang terbit)
   - File **Monitoring PR-PO** (PR yang sudah punya PO)
   - Format `.xlsx` / `.xls` / `.csv`. Nama file yang mengandung kata *"monitoring"* otomatis
     dikenali sebagai Monitoring PR-PO. Kedua file dapat dipilih sekaligus.
   - Atau klik **Muat Data Contoh** untuk melihat cara kerja dashboard tanpa file asli.

## Logika Perhitungan (mengikuti template Excel Anda)

| Konsep | Rumus |
|---|---|
| PR Outstanding | PR di *All Company PR* yang **tidak** ada di *Monitoring PR-PO* |
| Lead Time PR→PO | *Purchase order created date* − *PR created date* (kolom *Lead Time* dipakai bila tersedia) |
| Achievement SLA | Lead Time ≤ SLA = 100%, ≤ 1.5× = 75%, ≤ 2× = 50%, ≤ 3× = 25%, > 3× = 0% (SLA default 7 hari, bisa diubah) |
| Aging | Cut-off date − PR created date → `<30 Normal`, `30-60 Warning`, `60-90 Critical`, `>90 Overdue` |
| Workload | Total PR, with PO, outstanding, nilai outstanding, avg aging, avg lead time per PIC |
| PIC | Kolom *Preparer* (All Company PR); dapat diganti manual via **Reassignment** |

## Fitur

- **Dashboard Utama** — KPI (Total PR, Sudah PO, Outstanding, Avg Lead Time, Service Ratio),
  tren harian PR vs PO, aging distribution, top PIC/entity, PR outstanding terlama.
- **Distribusi & Workload PIC** — tabel workload balance per PIC + grafik per entity & status.
- **Outstanding by Item PR** — daftar item outstanding dengan pencarian, filter entity/aging, export.
- **PR Outstanding Detail** — tabel detail PR outstanding, kolom bisa diurutkan.
- **KPI Lead Time PR-PO** — distribusi achievement SLA, histogram lead time, lead time per PIC.
- **Dashboard PIC** — pandangan personal per staff procurement.
- **Reassignment PR** — pindahkan PR ke PIC lain (Kasi/Kabag/Kadep & Superadmin), dengan riwayat.
- **Filter rentang tanggal** — untuk analisis performa harian (Kasi ke atas).
- **Export** — CSV di semua tabel; data tersimpan otomatis di browser (localStorage).

## Struktur Proyek

```
├── dist/PR-Monitoring-Dashboard.html   ← FILE FINAL (single-file, buka langsung)
├── src/
│   ├── core.js            # parsing Excel, model data, perhitungan
│   ├── ui.js              # login role, views, chart, tabel
│   ├── style.css
│   └── index.template.html
├── assets/                # logo Petrindo (diekstrak dari Logo-CUAN.pdf)
├── vendor/                # Chart.js & SheetJS (di-embed ke file final)
├── build.py               # rakit single-file: python3 build.py
└── test_core.js           # smoke test: node test_core.js
```

## Catatan

- Logo Petrindo (hexagon CUAN) di-embed sebagai PNG transparan di header & halaman login.
- Semua data diproses **lokal di browser** — tidak dikirim ke server mana pun.
- Reassignment & pengaturan tersimpan di browser masing-masing pengguna (per komputer).
- Untuk data > ±20.000 baris, penyimpanan permanen browser bisa penuh; dashboard tetap berfungsi,
  hanya perlu memuat ulang file saat browser dibuka kembali.
