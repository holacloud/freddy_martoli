"""Pack Blender's transparent frames into WebGL-friendly atlases."""
from pathlib import Path
from PIL import Image
from math import ceil

root=Path(__file__).resolve().parents[2]
frames=root/'design/freddy_2d/fotogramas'
out=root/'pkg/web/static/sprites'
clips=['reposo','caminar','saltar','caer','aterrizar','agacharse','punetazo','disparar','dano','derrota']
paths=[frames/f'{name}-{col:02}.png' for name in clips for col in range(12)]
out.mkdir(parents=True,exist_ok=True)
for atlas_index in range(ceil(len(paths)/48)):
 chunk=paths[atlas_index*48:(atlas_index+1)*48]
 rows=ceil(len(chunk)/8)
 atlas=Image.new('RGBA',(8*256,rows*320),(0,0,0,0))
 for index,path in enumerate(chunk):
  with Image.open(path) as frame:
   assert frame.mode=='RGBA' and frame.size==(256,320)
   atlas.paste(frame,((index%8)*256,(index//8)*320))
 atlas.save(out/f'freddy-2d-{atlas_index}.png',optimize=True)
print(f'Empaquetados {len(paths)} fotogramas en atlas de hasta 2048 × 1920.')
