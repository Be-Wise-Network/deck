# Be Wise Network — Company Deck

Deck interaktif (HTML/CSS/JS murni, tanpa build) untuk Be Wise Network. Siap di-hosting gratis di GitHub Pages.

## Struktur

```
index.html            # semua slide
assets/css/style.css  # tema & layout (warna brand di :root)
assets/js/i18n.js     # teks Bahasa Indonesia & English
assets/js/deck.js     # navigasi & interaksi
assets/img/logo.png   # logo
.nojekyll             # agar GitHub Pages tidak memproses ulang file
```

## Jalankan lokal

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

## Deploy ke GitHub Pages

```bash
git init && git add . && git commit -m "Be Wise Network deck"
git branch -M main
git remote add origin https://github.com/<akun>/<repo>.git
git push -u origin main
```

Lalu di GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)`**. Deck akan tersedia di `https://<akun>.github.io/<repo>/`.

## Kontrol

| Aksi | Tombol |
|---|---|
| Slide berikut / sebelumnya | `→` `←`, `Spasi`, `PageDown/Up`, scroll mouse/trackpad, geser (swipe), tombol bawah |
| Awal / akhir | `Home` / `End` |
| Ringkasan semua slide | `O` (tutup `Esc`) |
| Layar penuh | `F` |
| Ganti bahasa | `L` atau tombol ID/EN |
| Link langsung ke slide | `index.html#slide-5`, bahasa: `?lang=en` |
| Export PDF | `Ctrl+P` → Save as PDF (satu slide per halaman) |

## Kustomisasi

- **Warna brand**: ubah `--brand-1` dan `--brand-2` di `assets/css/style.css`. Nilai saat ini diambil dari gradasi logo (`#6F68F9` → `#FC78FA`).
- **Teks**: ubah di `assets/js/i18n.js`, untuk kedua bahasa (`id` dan `en`).
- **Kontak email/WhatsApp**: buka komentar `TODO` di slide Kontak pada `index.html`, lalu isi data resmi.
- **Portofolio**: kartu saat ini hanya contoh (berlabel "Contoh"). Ganti teks `pf1`–`pf6` di `i18n.js` dengan studi kasus nyata, lalu hapus `pf.note` dan badge-nya.
