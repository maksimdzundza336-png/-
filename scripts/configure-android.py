from pathlib import Path
from shutil import copyfile
import xml.etree.ElementTree as ET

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
copyfile("scripts/MainActivity.java", main / "java/com/nohesi/shutokospec/MainActivity.java")
