# KWBR 2026: Start Here (app)

A small installable web app (PWA) for Ends of the Earth Cycling tour participants.
Content comes live from the tour's Start Here Menu Google Doc and the section docs it links to,
through a Google Apps Script feed. Edit the docs; the app updates the next time it opens with signal.
It keeps the last copy on the phone, so it works offline.

Files
- index.html, styles.css, app.js: the app
- config.js: FEED_URL = the Apps Script web app URL
- data.json: built-in snapshot, used until the live feed loads
- sw.js, manifest.webmanifest, icons/, img/: offline support, install icon, banner and footer
- apps-script/Code.gs: the feed script (lives in Google Apps Script, not on the web host)

Changing the app's design: edit the files and bump VERSION in sw.js.
