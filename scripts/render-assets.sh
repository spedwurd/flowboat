#!/bin/zsh
# Turns the SVG illustrations in demo-assets/source/ into PNG files using headless Google Chrome.
# You only need to re-run this if you change an SVG:  zsh scripts/render-assets.sh
# (You can also replace the PNGs with AI-generated images: keep the same file names. No real people!)
set -e
cd "$(dirname "$0")/.."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SRC="$PWD/demo-assets/source"

render() { # render <svg> <out.png> <width> <height>
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --window-size="$3,$4" --screenshot="$2" "file://$SRC/$1" >/dev/null 2>&1
  echo "  $2"
}

echo "Demo photos:"
for name in ethan-hockey maya-birthday biscuit-dog coffee-mug guitar garden; do
  render "$name.svg" "demo-assets/$name.png" 1200 900
done
render kitchen-table.svg demo-assets/upload-samples/kitchen-table.png 1200 900

echo "App icons:"
render icon.svg public/icons/icon-512.png 512 512
render icon-maskable.svg public/icons/icon-maskable-512.png 512 512
sips -z 192 192 public/icons/icon-512.png --out public/icons/icon-192.png >/dev/null && echo "  public/icons/icon-192.png"
sips -z 180 180 public/icons/icon-maskable-512.png --out src/app/apple-icon.png >/dev/null && echo "  src/app/apple-icon.png"
sips -z 64 64 public/icons/icon-512.png --out src/app/icon.png >/dev/null && echo "  src/app/icon.png"
