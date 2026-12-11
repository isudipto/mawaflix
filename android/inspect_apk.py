"""Print the manifest details and the classes inside the APK."""
import logging
import sys

logging.disable(logging.CRITICAL)

try:
    from loguru import logger
    logger.remove()
except Exception:
    pass

from androguard.core.apk import APK
from androguard.core.dex import DEX

path = sys.argv[1] if len(sys.argv) > 1 else "android/mawaflix.apk"
apk = APK(path)

print("== package   :", apk.get_package())
print("== version   :", apk.get_androidversion_name(), apk.get_androidversion_code())
print("== min/target:", apk.get_min_sdk_version(), "/", apk.get_target_sdk_version())
print("== perms     :", apk.get_permissions())
print("== activities:", apk.get_activities())
print("== main      :", apk.get_main_activity())

root = apk.get_android_manifest_xml()
app = root.find("application")
print("== app attrs :", dict(app.attrib) if app is not None else None)

for act in root.iter("activity"):
    print("== activity  :", dict(act.attrib))
    for item in act.iter("intent-filter"):
        for action in item.iter("action"):
            print("==   action  :", dict(action.attrib))
        for category in item.iter("category"):
            print("==   category:", dict(category.attrib))

for dex in apk.get_all_dex():
    d = DEX(dex)
    print("== dex       :", [c.get_name() for c in d.get_classes()])
