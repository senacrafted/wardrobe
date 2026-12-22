#!/bin/sh
# Puts the committed app online: main holds everything, gh-pages holds only the site folder.
set -e
cd "$(dirname "$0")"
# Every version gets its own file addresses, so a device never mixes files of two versions.
V=$(cat site/js/*.js site/css/app.css | shasum | cut -c1-8)
sed -i '' -E "s#(src=\"js/[a-z-]+\.js|href=\"css/app\.css)(\?v=[0-9a-f]+)?\"#\1?v=$V\"#" site/index.html
git diff --quiet site/index.html || git commit -qm "Version $V" site/index.html
[ "$1" = "--stamp" ] && exit 0
git push origin main
git subtree push --prefix site origin gh-pages
