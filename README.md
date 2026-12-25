# Stitched

A phone web app for thrifting. Photograph a piece, and it tells you what it is, roughly what it sells for in Singapore, and what to check before you trust the logo. It also finds second-hand markets and shops in a city.

It runs as a private page inside Claude, so it uses your own Claude plan and has no server.

## Build and test

    STITCHED_SHEET=<your Google Sheet id> python3 build.py
    node test.js

`python3 build.py friends` makes `friends.html`, a copy to share: no Sheet, no saving, no Finds.

`build.py` joins `head.html`, `app.js` and `logo-guide.txt` into `index.html`, which is the page to put in Claude. The Sheet id is left out of the repo on purpose. `test.js` needs Playwright, and fakes both the camera and Claude's answers, so it checks the app's steps and not its prices.
