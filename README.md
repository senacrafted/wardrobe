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

## Automatic labels

`site/js/reader.js` and `reader-worker.js` read a photo on the device with Marqo FashionSigLIP (Apache 2.0). The model is downloaded once from huggingface.co and the runtime from jsdelivr.net, both pinned to one version. It needs Safari 16.4 or newer; older devices get the labels through syncing.

Each type, style and pattern is compared with a stored description in `site/data/labels.json`. After adding a type or style in `engine.js`, add its description to `tools/labels.prompts.json`, run `python3 labels_server.py 8790` inside `tools`, open `http://127.0.0.1:8790/labels.html`, then run `python3 tools/pack_labels.py` from the project folder. Keep the types in the same order as `engine.js`.
