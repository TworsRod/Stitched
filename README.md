# Stitched

A phone web app for thrifting. Photograph clothes, shoes, accessories or a vintage find such as a knife, phone or clock, and it tells you what it is, roughly what it sells for in Singapore, and what to check before you trust the logo or maker's mark. It also finds second-hand markets and shops in a street, area or city: clothes by default, or shoes and bags, antiques or electronics.

Under the price it shows a fake-check summary, a condition grade (tap it to see what other grades would sell for), the era and a rough rarity, and it can make a card of a find to send to a friend. My finds adds up what you bought, spent and what it is worth.

It runs as a private page inside Claude, so it uses your own Claude plan and has no server. If your Claude account has the Firecrawl connector, each listing search and shop search also asks Firecrawl (2 Firecrawl credits); without it, or in the friends' copy, only Claude searches.

## Build and test

    STITCHED_SHEET=<your Google Sheet id> python3 build.py
    node test.js

`python3 build.py friends` makes `friends.html`, a copy to share: no Sheet, no saving, no Finds.

`build.py` joins `head.html`, `app.js` and `logo-guide.txt` into `index.html`, which is the page to put in Claude. The Sheet id is left out of the repo on purpose. `test.js` needs Playwright, and fakes both the camera and Claude's answers, so it checks the app's steps and not its prices.
