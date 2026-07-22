# Hoodland — versi web instan (playable demo)

`index.html` adalah game Hoodland yang **berjalan sepenuhnya di browser** — tidak butuh dompet, blockchain, atau proses build. Progres pemain disimpan di `localStorage`. Logika & keseimbangan gameplay-nya sama dengan versi on-chain di `contracts/`, dengan waktu yang dipercepat supaya langsung seru dimainkan.

## Cara host (pilih salah satu)

- **Buka langsung**: klik dua kali `index.html` — langsung jalan di browser.
- **Vercel**: New Project → import repo → **Root Directory** = `web`, Framework = *Other*, Output = `web` (tanpa build command). Deploy.
- **Netlify / GitHub Pages / server statis apa pun**: cukup sajikan folder `web/` (atau file `index.html`-nya). Zero config.

> Ini versi demo yang jalan di browser. Untuk versi **on-chain** di Robinhood Chain, lihat `contracts/` (deploy) dan `frontend/` (dApp wagmi/viem) di root repo.
