"""assets/icon-*.png 생성. 실행: python3 tools/make_icons.py"""
import glob
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ASSETS = Path(__file__).resolve().parent.parent / "assets"
SIZES = (16, 32, 64, 80, 128)
BLUE = (31, 95, 208, 255)
SCALE = 8

FONT_DIRS = ("/usr/share/fonts", "/usr/local/share/fonts", str(Path.home() / ".fonts"),
             str(Path.home() / ".local/share/fonts"), "/System/Library/Fonts", "C:/Windows/Fonts")
KOREAN = ("NotoSansCJK*Bold*", "NotoSansKR*Bold*", "NanumGothicBold*", "NanumBarunGothicBold*",
          "malgunbd*", "NotoSansCJK*", "NotoSansKR*", "Nanum*Gothic*", "UnDotum*", "malgun*", "AppleSDGothicNeo*")
LATIN = ("DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf", "DejaVuSans.ttf", "arialbd.ttf", "*Sans*Bold*.ttf", "*.ttf")


def find_font(patterns):
    for pattern in patterns:
        for folder in FONT_DIRS:
            for path in sorted(glob.glob(f"{folder}/**/{pattern}", recursive=True)):
                if path.lower().endswith((".ttf", ".otf", ".ttc")):
                    return path
    return None


def draw_icon(size, text, font_path):
    big = size * SCALE
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=big // 5, fill=BLUE)
    limit = big * 0.8
    points = big
    while True:
        font = ImageFont.truetype(font_path, points)
        box = draw.multiline_textbbox((0, 0), text, font=font, spacing=points // 8, align="center")
        width, height = box[2] - box[0], box[3] - box[1]
        if (width <= limit and height <= limit) or points <= 8:
            break
        points = int(points * 0.95)
    draw.multiline_text(((big - width) / 2 - box[0], (big - height) / 2 - box[1]), text,
                        font=font, fill="white", spacing=points // 8, align="center")
    return image.resize((size, size), Image.LANCZOS)


def main():
    korean = find_font(KOREAN)
    font_path = korean or find_font(LATIN)
    if not font_path:
        raise SystemExit("사용할 수 있는 폰트를 찾지 못했습니다.")
    # 16px에서는 글자가 뭉개지므로 짧은 글자를 쓴다.
    label, tiny = ("한/A", "한") if korean else ("KO\nEN", "EN")
    ASSETS.mkdir(exist_ok=True)
    for size in SIZES:
        path = ASSETS / f"icon-{size}.png"
        draw_icon(size, tiny if size == 16 else label, font_path).save(path)
        print(path.name, path.stat().st_size, "bytes")
    print("font:", font_path)


if __name__ == "__main__":
    main()
