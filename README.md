# SAPPERS COTTAGE 11SLE — Booking Availability Calendar

Read-only public booking availability calendar with an animated photo background, contact info (`0764488387`), and a live-updating admin panel — **100% hostable on GitHub Pages**.

- **Public Calendar:** `https://aruna67.github.io/sappers-cottage-11sle/`
- **Admin Panel:** `https://aruna67.github.io/sappers-cottage-11sle/admin.html` (Default PIN: `11SLE`)

## How to Enable GitHub Pages (GitHub Only)

1. Open your repository on GitHub → **Settings** → **Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
4. Wait ~1 minute — your live shareable link will be `https://aruna67.github.io/sappers-cottage-11sle/`.

## How to Use Admin Panel on GitHub Pages

1. Create a **Fine-grained Personal Access Token** on GitHub:
   - **GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**
   - Under **Repository access**, select **Only select repositories** → `sappers-cottage-11sle`.
   - Under **Permissions → Repository permissions**, set **Contents** to **Read and write**.
2. Open `admin.html`, enter PIN `11SLE` and paste your token (saved only in your browser's `localStorage`).
3. Every date you mark as **Booked** or **Available** is saved directly to `data/bookings.json` in your GitHub repo and updates the public calendar live!
