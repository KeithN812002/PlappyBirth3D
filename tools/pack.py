# Gộp ảnh vào assets.js (data URI) để mở index.html trực tiếp từ ổ đĩa vẫn chạy.
import sys, base64, io, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
src,out=sys.argv[1],sys.argv[2]
atlas=Image.new('RGBA',(1536,1024))
for i,n in enumerate(['bush','fern','vine','broad','grass','flower']): atlas.paste(Image.open(f'{src}/leaf_{n}.png').convert('RGBA'),(i%3*512,i//3*512))
a=np.array(atlas); idx=distance_transform_edt(a[...,3]<140,return_distances=False,return_indices=True)   # loang màu lá ra vùng trong suốt
a[...,:3]=a[...,:3][idx[0],idx[1]]; b=io.BytesIO(); Image.fromarray(a).save(b,'WEBP',quality=86,exact=True,method=6)
files={'leaves':('webp',b.getvalue())}
for n in ['rock_c','rock_n','moss_c','moss_n','water','mist']: files[n]=('webp',open(f'{src}/{n}.webp','rb').read())
files['feather']=('png',open(f'{src}/feather.png','rb').read())
open(out,'w').write('// Tạo tự động bởi tools/pack.py\nconst ASSETS = {\n'+''.join(f"  {k}: 'data:image/{t};base64,{base64.b64encode(d).decode()}',\n" for k,(t,d) in files.items())+'};\n')
print({k:len(d) for k,(t,d) in files.items()})
