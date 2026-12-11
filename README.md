# MawaFlix — GitHub Pages movie website

A responsive, Netflix-inspired static movie catalogue. It uses plain HTML, CSS and JavaScript, so it can be hosted directly with GitHub Pages.

## 1. Add your own movie information

Open `movies.js` (or use the admin page). Add only movies you own or are authorized to share.

For each movie:
- `title`: movie title
- `source`: `drive` (Google Drive), `youtube` or `link` (a direct video file URL). Default is `drive`.
- `year`: release year
- `genre`: category
- `rating`: your display rating
- `duration`: runtime
- `description`: short synopsis
- `poster`: optional public image URL (or a relative path such as `assets/posters/movie-1.jpg`)
- `driveId`: Google Drive file ID (movies only, `source: drive`)
- `youtubeId`: YouTube video ID (movies only, `source: youtube`)
- `videoUrl`: full video file URL (movies only, `source: link`)
- `type`: `movie` or `series`
- `episodes`: for a series, a list of entries like `{ title, driveId }`, `{ title, youtubeId }` or `{ title, videoUrl }`. All episodes show inside one card.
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

## 2. Add movies with the admin page

The admin page works with GitHub directly. It needs no server. It reads `movies.js` from the repository, and each save makes one commit. GitHub Pages then updates the live site in about 30-60 seconds.

1. Open `https://YOUR-USERNAME.github.io/mawaflix/admin.html` (or `admin.html` on your computer).
2. Create a fine-grained token at <https://github.com/settings/personal-access-tokens/new>:
   - Repository access: **Only select repositories** → `mawaflix`
   - Repository permissions → **Contents: Read and write**
   - Nothing else is needed.
3. Paste the token in the **Access token** field and click **Connect**.
4. Choose the source tab (**Google Drive**, **YouTube** or **Video link**), then **Movie** or **Web series**. For a series, click **+ Add episode** and paste one link per episode.
5. Fill the form. Paste the full Google Drive share link; the file ID is read for you.
6. Click **Save to GitHub**. Edit and Delete work the same way.

Notes:
- The token stays in your browser until the tab closes. Tick **Keep the token after I close the browser** to store it in localStorage. Use **Forget token** on a shared computer, and revoke the token on GitHub if it leaks.
- Anyone can open the admin page, but without a token they cannot change anything.
- Every save is one commit, so you can undo a bad change from the repository history.
- If GitHub reports a conflict, click **Reload from GitHub** and save again.

### Optional: preview before you publish

`npm start` serves the site and the admin page on `http://127.0.0.1:5050` for a local preview. It changes no files. Node.js 18 or newer is needed.

## 3. Android app

The file `mawaflix.apk` is a small Android app. It opens the live MawaFlix site in a full screen window, with no address bar. Links to other sites open in the phone's own apps.

To install:
1. On the phone, open `https://YOUR-USERNAME.github.io/mawaflix/mawaflix.apk`.
2. Allow the browser to install an unknown app, if it asks.
3. Open **MawaFlix** from the app list.

Video playback inside the app still uses Google Drive's player, the same as the website.

The source is in `android/`. To rebuild:
1. Run `bash android/build-tools-setup.sh` once. It downloads Java and the Android build tools into the temp folder, not into the system.
2. Run `bash android/build-apk.sh`. It writes `android/mawaflix.apk`.

## 4. Test locally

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
- Nothing is saved in the viewer's browser. The site keeps no watch history.

## Project files

- `index.html` — page structure
- `styles.css` — responsive dark theme
- `movies.js` — editable movie catalogue and Drive IDs
- `app.js` — search, filters, details, episodes and player
- `admin.html` — admin page that adds Google Drive links through the GitHub API
- `catalog-tools.js` — shared helpers for reading and writing `movies.js`
- `server.js` — optional local preview server
- `package.json` — `npm start` script for the preview server
