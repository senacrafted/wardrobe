# Wardrobe

A web app that holds your clothes and suggests outfits for a style and the weather.
Open it at https://senacrafted.github.io/wardrobe/

Clothes and photos are stored only on the device that opens the app. They are never uploaded here.

## Put it on an iPad (once)

1. Open the address in Safari.
2. Tap Share, then Add to Home Screen.
3. Always open it from that icon, and add clothes there.

Deleting the icon, or clearing Safari's website data, can delete the wardrobe. Make a backup first in Settings.
To move to another device, save a backup, open the same address there and choose Restore a backup.

## Changing the app

- The app is the `site` folder. Styles are the `STYLES` list in `site/js/engine.js`.
- It is written for old Safari (iPadOS 15), so there is no build step and no modern syntax.
- `./publish.sh` puts the committed version online. It takes a minute or two to appear.

Tests, using the JavaScript engine built into macOS:

    /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc tests/engine.test.js

## Tracking and products
- Days worn or planned, trips, prices and wash counts are stored on the device and included in backups.
- Product links are read through microlink.io (small free allowance, blocked by some shops). Pasting the shop's picture always works as the alternative.
- `js/track.js` holds dates, wash rules and statistics. `js/products.js` holds link lookup.
- `js/sync.js` keeps devices the same through the private `wardrobe-data` project, using a key typed into each device. `js/cut.js` removes photo backgrounds on the device.
