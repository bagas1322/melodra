# Melodra

Web app streaming musik full track berbasis warna solid tanpa iklan, gradient, atau efek glassmorphism.

## Struktur Proyek

```
Melodra/
  backend/      Python FastAPI + yt-dlp + Deezer/iTunes proxy + LRCLIB
  frontend/     React (Vite) + TypeScript + Tailwind CSS + Framer Motion
```

## Menjalankan Backend

```bash
cd backend
python -m pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Endpoint utama: `/health`, `/search`, `/charts`, `/genre/{slug}`, `/stream`, `/video`, `/audio-proxy`, `/lyrics`, `/cache`.

## Menjalankan Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend berjalan di `http://localhost:5173` dan meneruskan request `/api/*` ke `http://127.0.0.1:8000`.
