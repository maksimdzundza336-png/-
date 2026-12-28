from io import BytesIO
from pathlib import Path
from shutil import copyfile
import xml.etree.ElementTree as ET

from PIL import Image, ImageOps

main = Path("android/app/src/main")
manifest = main / "AndroidManifest.xml"
ns = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ns)
android = "{" + ns + "}"
tree = ET.parse(manifest)
root = tree.getroot()
app = root.find("application")
app.set(android + "hardwareAccelerated", "true")
app.set(android + "usesCleartextTraffic", "false")
activity = app.find(f"activity[@{android}name='.MainActivity']")
activity.set(android + "screenOrientation", "sensorLandscape")
if root.find(f"uses-permission[@{android}name='android.permission.INTERNET']") is None:
    ET.SubElement(root, "uses-permission", {android + "name": "android.permission.INTERNET"})
tree.write(manifest, encoding="utf-8", xml_declaration=True)
copyfile("scripts/MainActivity.java", main / "java/com/velox/game/MainActivity.java")

# Android 8+ uses the adaptive foreground. Older launchers use square or round PNGs.
icon = Path("icon.png")
if not icon.is_file():
    from cairosvg import svg2png
    icon = BytesIO(svg2png(url="velox.svg"))
source = Image.open(icon).convert("RGBA")
res = main / "res"
(res / "values/ic_launcher_background.xml").write_text(
    '<resources><color name="ic_launcher_background">#090d14</color></resources>\n'
)
for density, size in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)):
    folder = res / ("mipmap-" + density)
    square = ImageOps.pad(source, (size, size), method=Image.Resampling.LANCZOS)
    square.save(folder / "ic_launcher.png")
    square.save(folder / "ic_launcher_round.png")
    # Keep the mark inside the launcher mask on a 108dp adaptive canvas.
    art, canvas = size * 5 // 4, size * 9 // 4
    foreground = Image.new("RGBA", (canvas, canvas))
    foreground.paste(ImageOps.pad(source, (art, art)), (size // 2, size // 2))
    foreground.save(folder / "ic_launcher_foreground.png")

# Replace the generated Capacitor splash on older Android releases.
for path in res.glob("drawable*/splash.png"):
    with Image.open(path) as template:
        width, height = template.size
    size = min(width, height) // 3
    logo = ImageOps.pad(source, (size, size))
    splash = Image.new("RGB", (width, height), "#090d14")
    splash.paste(logo, ((width - size) // 2, (height - size) // 2), logo)
    splash.save(path)
