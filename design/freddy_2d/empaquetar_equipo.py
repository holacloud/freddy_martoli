"""Pack the new poses and hand anchors for the web renderer."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2]
frames=root/'design/freddy_2d/fotogramas_equipo'
clips=['cambiar','dispararv2','navaja','espada']
atlas=Image.new('RGBA',(8*256,6*320),(0,0,0,0))
for index,path in enumerate(frames/f'{clip}-{i:02}.png' for clip in clips for i in range(12)):
 with Image.open(path) as frame:
  assert frame.mode=='RGBA' and frame.size==(256,320)
  atlas.paste(frame,((index%8)*256,(index//8)*320))
out=root/'pkg/web/static/sprites';out.mkdir(parents=True,exist_ok=True)
atlas.save(out/'freddy-2d-equipo.png',optimize=True)
raw=(root/'design/freddy_2d/anclajes_equipo.json').read_text()
(root/'pkg/web/static/js/freddyAnchors.js').write_text('/* Hand positions exported from the Blender rig. */\n(function(g){g.FREDDY_ANCHORS='+raw+';})(typeof window!=="undefined"?window:globalThis);\n')
print('48 fotogramas y anclajes empaquetados')
