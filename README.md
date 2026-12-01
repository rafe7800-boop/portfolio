# DIU Student Assistant (static demo)

Pure HTML + CSS + Vanilla JS. No Python, no database. Data is kept in the browser's localStorage. 

## Files
- index.html  - page shell
- style.css   - design
- app.js      - local "backend" (localStorage) + all UI logic

## Run locally
Open index.html in a browser (or: python -m http.server, then http://localhost:8000).

## Deploy on GitHub Pages
Upload the files to the repo root, then Settings -> Pages -> Branch: main, Folder: / (root).

## Demo accounts
- Student: tanvir@diu.demo / demo123
- Expert (verified): karim@diu.demo / demo123
- Expert (pending): sadia@diu.demo / demo123
- Admin: admin@diu.demo / admin123  (use the Admin tab)

## Notes
- Data is per-browser; visitors do not see each other's posts. Clear site data to reset the demo.
- Admin password is visible in app.js (demo only).
- Add a real AI later: app.js -> handle() -> POST /posts (placeholder comment) and demoChat().
