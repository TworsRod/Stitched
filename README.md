# Stitched

A phone web app for thrifting. Photograph clothes, shoes, accessories or a vintage find such as a knife, phone or clock, and it tells you what it is, what it costs new and roughly what it resells for in Singapore, and what to check before you trust the logo or maker's mark. It also finds second-hand markets and shops in a street, area or city: clothes by default, or flea markets, shoes and bags, antiques or electronics. Flea markets lists second-hand markets first, then night, weekend and pop-up ones.

**Shops** opens a map: coloured pins for second-hand shops and markets (green thrift, purple vintage, red market, orange night market, blue other; 🔥 means rated 4.8 or more by 200 or more people), a search box for shops or cities, **Search this area**, filters, and a list by distance. Tapping a shop shows its rating, whether it is open now, hours, type, address, phone, Instagram or website and directions, as far as Google Maps lists them. Shops come from Google Maps through your Firecrawl connector, and each tap that searches costs 10 Firecrawl credits, or 20 with Flea markets chosen, as it looks for night markets too. Shops already found are kept in your browser. The page can't load map tiles or read your location, so streets are drawn from OpenStreetMap files in `maps/` (Hanoi, Ho Chi Minh City, Bangkok, Tokyo, Osaka, Seoul), made with `mapdata.py`; Singapore and Malaysia use map pictures instead (below). Elsewhere the pins sit on a plain background. Streets are drawn once into tiles, which dragging only slides. Tap the OpenStreetMap credit three times for a speed readout. The friends' copy has no map.

For brands that are often faked, a second, closer look then runs by itself: the app cuts the logo and labels out of your full-size photos so small stitching and print can be read, adds that brand's sheet from `brands/` (first line: `# Name | other names`), and searches a style code if one is readable. If Claude wasn't sure what the item is, this look can correct the name and price, and the listings are searched after it with the better name. An item it can't name at all gets the look too, if it may be worth S$30 or more and shows a label or mark. It uses more of your Claude plan, never takes a warning back, and photos still can't prove anything genuine. Under the price it shows a fake-check summary, a condition grade (tap it to see what other grades would sell for), the era and a rough rarity, and it can make a card of a find to send to a friend. My finds adds up what you bought, spent and what it is worth.

It runs as a private page inside Claude, so it uses your own Claude plan and has no server. If your Claude account has the Firecrawl connector, each listing search also asks Firecrawl three times, for Carousell, eBay and the price new (6 Firecrawl credits), and each shop search once (2 credits); without it, or in the friends' copy, only Claude searches.

## Build and test

    STITCHED_SHEET=<your Google Sheet id> STITCHED_TILES=<tiles.json> python3 build.py
    node test.js

`python3 build.py friends` makes `friends.html`, a copy to share: no Sheet, no saving, no Finds.

`build.py` joins `head.html`, `app.js`, `map.js`, `logo-guide.txt` and `brands/` into `index.html`, which is the page to put in Claude, with the Firecrawl tool `firecrawl_scrape` declared. The Sheet id is left out of the repo on purpose. `test.js` needs Playwright, and fakes both the camera and Claude's answers, so it checks the app's steps and not its prices.

Shops, sizes, notes and the last check are also copied to an "App data" tab in your Sheet and read back on opening, because the Claude app can clear the page's storage when it quits. Don't edit that tab.

The map is ready-made pictures (Singapore, Malaysia and around, plus Hanoi, Ho Chi Minh City, Bangkok, Tokyo, Osaka and Seoul), kept in the artifact's upload storage (declare the `assets` capability). `detail/` draws them (`get.py`, then `make.js`) and `upload.py` names them for upload; map data © OpenStreetMap contributors and Overture Maps Foundation, ODbL.
