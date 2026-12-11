# SAPPERS COTTAGE 11SLE — Booking Availability Calendar

Read-only public booking availability calendar with an animated photo background and a live-updating admin panel.

- **Contact:** `0764488387`
- **Public Calendar:** `/`
- **Admin Panel:** `/admin` (Default PIN: `11SLE`)

## Run Locally

```bash
node server.js
```

Open `http://localhost:3000/` for the public calendar and `http://localhost:3000/admin` for the admin panel.

## Publish & Get a Shareable Live Link

> Note: GitHub Pages only serves static HTML files and cannot run the Node.js backend (`server.js`) needed for `/admin` and live updates.

To share a live working URL after pushing to GitHub:
1. Push this repository to GitHub.
2. Go to [Render](https://render.com) (free tier) → **New +** → **Web Service** → connect your GitHub repository.
3. Render will automatically detect [`render.yaml`](render.yaml) and give you a public `https://...onrender.com` link you can share!
