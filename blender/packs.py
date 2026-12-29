import bpy, glob, os, sys, zipfile
from bl_ext.user_default.mpfb.services.locationservice import LocationService
d=LocationService.get_user_data(); print("USERDATA",d); os.makedirs(d,exist_ok=True)
root=r"D:/Documents/Claude project files/管弦乐团/下载"
for p in sorted(glob.glob(root+"/*/p.zip")):
    with zipfile.ZipFile(p) as z:
        for n in z.namelist():
            assert not os.path.isabs(n) and '..' not in n.split('/'), n
        z.extractall(d)
    print("OK",p)
print(sorted(os.listdir(d)))
