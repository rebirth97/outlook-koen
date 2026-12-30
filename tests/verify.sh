#!/usr/bin/env bash
# 아이콘 생성부터 스크린샷까지 전체 검증. 실행: bash tests/verify.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-$HOME/workspace/toolchain/browsers/chrome-headless-shell/linux-159.0.8154.112/chrome-headless-shell-linux64/chrome-headless-shell}"

echo "== 아이콘"
python3 tools/make_icons.py

echo "== manifest.xml"
python3 - <<'PY'
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image
root = ET.parse("manifest.xml").getroot()
base = "https://rebirth97.github.io/outlook-koen/"
seen = set()
for node in root.iter():
    url = node.get("DefaultValue", "")
    if url.startswith(base):
        seen.add(url[len(base):] or "index.html")
for name in sorted(seen):
    assert Path(name).is_file(), f"매니페스트가 가리키는 파일 없음: {name}"
for size in (16, 32, 64, 80, 128):
    assert Image.open(f"assets/icon-{size}.png").size == (size, size)
print("OK  XML 파싱, 참조 파일 존재, 아이콘 크기")
PY

echo "== 앱 스크립트와 번역 API"
NODE_USE_ENV_PROXY=1 node tests/check-app.mjs

echo "== 스크린샷"
proxy="${https_proxy:-${HTTPS_PROXY:-}}"
shot() {  # 출력파일 너비 높이 주소
  local args=(--hide-scrollbars --virtual-time-budget=30000 "--window-size=$2,$3" "--screenshot=$PWD/$1")
  if [ -n "$proxy" ]; then args+=("--proxy-server=$proxy"); fi
  if [ "$(id -u)" = 0 ]; then args+=(--no-sandbox); fi
  rm -f "$1"
  "$CHROME" "${args[@]}" "$4"
  test -s "$1"
}
shot screenshot-ko.png 375 1900 "file://$PWD/index.html?sample=ko"
shot screenshot-en.png 1000 1300 "file://$PWD/index.html?sample=en"
shot screenshot-guide.png 900 2400 "file://$PWD/%EC%84%A4%EC%B9%98%EC%95%88%EB%82%B4.html"
echo "스크린샷은 만들어졌습니다. 번역이 표시됐는지 직접 열어 확인하세요."

echo "== 파일 크기"
find . -type f -not -path './.git/*' -printf '%s\t%p\n' | sort -k2
