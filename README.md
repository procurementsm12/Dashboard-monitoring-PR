# PR Monitoring Dashboard — Petrindo

Aplikasi web **Node.js (Express)** untuk monitoring Purchase Requisition (PR) → Purchase Order (PO)
tim Procurement: Lead Time berbasis SLA, Outstanding PR & Outstanding by Item, Aging, Workload per
PIC, hingga reassignment manual. Dibangun dari logika *Laporan Distribusi PIC Procurement* yang
disederhanakan dari Blueprint Mini ERP EQUIP agar mudah dipakai sehari-hari.

## Cara Menjalankan

```bash
npm install
npm start
# buka http://localhost:3000
```

Port dapat diubah: `PORT=8080 npm start`. Data tersimpan sebagai file JSON di folder `data/`
(otomatis dibuat; dapat dipindahkan dengan env `DATA_DIR`).

## Cara Pakai

1. Buka `http://localhost:<port>` di browser (semua user di jaringan yang sama bisa mengakses
   `http://<ip-server>:<port>`).
2. Pilih role:
   - **Staff Procurement** → pilih nama Anda → dashboard PR pribadi.
   - **Kasi / Kabag / Kadep** → monitoring tim + reassignment + filter tanggal.
   - **Superadmin** → akses penuh + kelola data & pengaturan.
3. Muat data via menu **Sumber Data & Pengaturan**:
   - **All Company PR** (semua PR yang terbit) dan **Monitoring PR-PO** (PR yang sudah punya PO),
     format `.xlsx` / `.xls` / `.csv`.
   - Nama file yang mengandung kata *"monitoring"* otomatis dikenali sebagai Monitoring PR-PO.
     Kedua file dapat diunggah sekaligus.
   - Parsing dilakukan di server; hasilnya tersimpan terpusat sehingga semua pengguna melihat
     data yang sama (termasuk hasil reassignment).
   - Tombol **Muat Data Contoh** tersedia untuk demo tanpa file asli.

## Logika Perhitungan (mengikuti template Excel)

| Konsep | Rumus |
|---|---|
| PR Outstanding | PR di *All Company PR* yang **tidak** ada di *Monitoring PR-PO* |
| Lead Time PR→PO | *Purchase order created date* − *PR created date* (kolom *Lead Time* dipakai bila ada) |
| Achievement SLA | LT ≤ SLA = 100%, ≤ 1.5× = 75%, ≤ 2× = 50%, ≤ 3× = 25%, > 3× = 0% (SLA default 7 hari, bisa diubah) |
| Aging | Cut-off date − PR created date → `<30 Normal`, `30-60 Warning`, `60-90 Critical`, `>90 Overdue` |
| Workload | Total PR, with PO, outstanding, nilai outstanding, avg aging, avg lead time per PIC |
| PIC | Kolom *Preparer* (All Company PR); dapat diganti manual via **Reassignment** |

## Fitur

- **Dashboard Utama** — 5 KPI (Total PR, Sudah PO, Outstanding, Avg Lead Time, Service Ratio),
  tren harian PR vs PO, distribusi aging, top PIC/entity, PR outstanding terlama.
- **Distribusi & Workload PIC** — tabel workload balance + grafik per entity & status.
- **Outstanding by Item PR** — pencarian, filter entity/aging, export CSV.
- **PR Outstanding Detail** — tabel detail dengan sorting kolom.
- **KPI Lead Time PR-PO** — distribusi achievement SLA, histogram lead time, lead time per PIC.
- **Dashboard PIC** — pandangan personal per staff procurement.
- **Reassignment PR** — pindahkan PR ke PIC lain (Kasi ke atas), riwayat tersimpan di server.
- **Filter rentang tanggal** — analisis performa harian (Kasi ke atas).
- **Export CSV** di semua tabel.

## API

| Endpoint | Metode | Fungsi |
|---|---|---|
| `/api/model` | GET | Seluruh item PR + agregasi + pengaturan |
| `/api/upload` | POST (multipart `files`) | Unggah & parse Excel Monitoring PR-PO / All Company PR |
| `/api/demo` | POST | Muat data contoh |
| `/api/clear` | POST | Hapus data di server |
| `/api/settings` | GET / POST | SLA & cut-off date |
| `/api/reassign` | POST | Reassignment PR (`{pr, pic, reason}`) |
| `/api/reassign/revert` | POST | Batalkan reassignment (`{pr}`) |
| `/api/reassign/log` | GET | Riwayat reassignment |

## Struktur Proyek

```
├── server.js               # Entry point Express
├── src/
│   ├── core.js             # Model data, perhitungan SLA/lead time/aging/workload (murni)
│   ├── excel.js            # Parser workbook Excel (pencocokan kolom fleksibel)
│   ├── routes.js           # REST API
│   └── store.js            # Persistensi JSON (folder data/)
├── public/
│   ├── index.html          # Shell frontend
│   ├── css/style.css
│   ├── js/app.js           # Aplikasi frontend (vanilla JS + Chart.js)
│   ├── vendor/chart.umd.min.js
│   └── assets/             # Logo Petrindo
├── test_core.js            # Test modul inti (20 checks)
├── test_server.js          # Test integrasi API via HTTP (16 checks)
├── test_ui.js              # Smoke test UI via jsdom (18 checks, butuh: npm i --no-save jsdom)
└── package.json
```

## Test

```bash
npm test          # core + server
npm i --no-save jsdom && node test_ui.js   # opsional: smoke test UI
```

## Catatan

- Logo Petrindo (hexagon CUAN) ter-embed sebagai PNG transparan di header & halaman login.
- Role & sesi login disimpan di browser masing-masing (client-side); data & reassignment tersimpan
  di server (shared).
- Untuk produksi internal, jalankan di server kantor dengan `pm2` atau sebagai service systemd.
