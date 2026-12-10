# Habit Tracker

Minimalist habit tracker: React + Tailwind CSS (v4) + Vite, data in `localStorage`.
Live at https://zhluhu-cmd.github.io/it-pmo-kanban/my-app/

- Daily and 3×-a-week habits, ticked with exact timestamps
- Current / longest streak, 30-day completion rate, 6-month heatmap
- "Usually done by …" hint when a habit is running late
- Fix missed days from the "Last 7 days" strip (backfilled days don't skew the usual time)
- Installable, works offline (service worker in `public/sw.js`)
- Export / restore a JSON backup

```sh
npm install
npm run dev     # http://localhost:5173
npm run build   # static output in dist/
```

If you change `public/sw.js` caching behaviour, bump its `CACHE` name.
