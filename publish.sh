#!/bin/sh
# Puts the committed app online: main holds everything, gh-pages holds only the site folder.
set -e
cd "$(dirname "$0")"
git push origin main
git subtree push --prefix site origin gh-pages
