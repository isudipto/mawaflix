# MawaFlix — GitHub Pages movie website

A responsive, Netflix-inspired static movie catalogue. It uses plain HTML, CSS and JavaScript, so it can be hosted directly with GitHub Pages.

## 1. Add your own movie information

Open `movies.js`. Replace the six sample entries with movies you own or are authorized to share.

For each movie:
- `title`: movie title
- `year`: release year
- `genre`: category
- `rating`: your display rating
- `duration`: runtime
- `description`: short synopsis
- `poster`: optional public image URL (or a relative path such as `assets/posters/movie-1.jpg`)
- `driveId`: Google Drive file ID
- `featured`: set `true` for the hero movie
- `colors`: fallback poster colors if no poster is provided

### Find the Google Drive file ID

A Drive sharing link often looks like:

`https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing`

The file ID is:

`1AbCdEfGhIjKlMnOp`

Paste only that ID into `driveId` in `movies.js`.

For each video in Drive:
1. Upload the video.
2. Open Share → General access.
3. Choose **Anyone with the link** and **Viewer**, if you accept that anyone with the link may access it.
4. Copy the file ID into `movies.js`.

The player uses Google's preview embed:
`https://drive.google.com/file/d/FILE_ID/preview`

Google Drive is not a dedicated video CDN. Google may impose playback limits, and large files or repeated viewing can fail. Test each file with your intended viewers. Do not use this setup to distribute copyrighted movies without permission.

## 2. Add movies from the admin page

The site stays static on GitHub Pages. A small backend runs on your own computer and changes `movies.js` for you. It uses only Node built-in modules, so you do not install anything.

1. Install Node.js 18 or newer if you do not have it.
2. Open a terminal in this folder and run:

   ```bash
   npm start
   ```

3. Open `http://127.0.0.1:5050/admin` in your browser.
4. Fill the form. Paste the full Google Drive share link; the file ID is read for you.
5. Click **Save movie**.
6. Click **Publish to GitHub**. The push goes to `main`, and the live site updates in about 30-60 seconds.

Notes:
- The server listens only on `127.0.0.1`, so other computers cannot reach it. Stop it with `Ctrl+C`.
- Before every change, a copy of the old `movies.js` is saved in `.mawaflix-backups/` (last 20 copies, not sent to GitHub).
- Publish needs git push access. `gh auth setup-git` sets this up if a push fails.
- `admin.html` is only useful on your computer. It has no effect on the public site.
- API routes: `GET/POST /api/movies`, `PUT/DELETE /api/movies/:id`, `POST /api/publish`, `GET /api/status`.

## 3. Test locally

You can open `index.html` directly in a browser. For a local web server, run this from the project folder:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## 4. Publish with GitHub Pages

1. Create a GitHub repository named `mawaflix` (public repository is simplest for GitHub Pages).
2. Upload `index.html`, `styles.css`, `movies.js`, `app.js`, and this README to the repository root.
3. Open repository **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then Save.
6. Wait for the deployment. Your URL will look like:
   `https://YOUR-USERNAME.github.io/mawaflix/`

## Notes about privacy

- A public GitHub Pages site is public. Hiding a link or adding a frontend-only password does not make it private.
- Anyone with a Drive link can potentially access the file when Drive sharing is set to “Anyone with the link”.
- Do not put passwords, API keys, or private credentials in these files.
- Continue Watching is saved in the viewer's own browser using localStorage. It does not sync between devices.
- This version tracks that a movie was opened, not the exact playback timestamp. Google Drive's embedded player does not expose reliable playback progress to this static site.

## Project files

- `index.html` — page structure
- `styles.css` — responsive dark theme
- `movies.js` — editable movie catalogue and Drive IDs
- `app.js` — search, filters, details, player and Continue Watching
- `server.js` — local admin backend that writes `movies.js` and publishes to GitHub
- `admin.html` — local admin page for adding Google Drive links
- `package.json` — `npm start` script for the backend
