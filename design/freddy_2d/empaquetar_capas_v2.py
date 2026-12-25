"""Pack Blender's independent animation layers into shared web atlases."""
from pathlib import Path
from PIL import Image
import json, math
root=Path(__file__).resolve().parents[2]
design=root/'design/freddy_2d'
source=json.loads((design/'capas_v2.json').read_text())
frames=design/'fotogramas_capas_v2'
clips={};cursor=0
for clip in source['clips']:
 clips[clip['name']]={'start':cursor,'frames':clip['frames'],'duration':clip['duration'],'loop':clip['loop'],'layer':clip['layer']}
 cursor+=clip['frames']
columns,rows=8,6
# Keep the Blender originals at full resolution while using compact atlases
# on mobile GPUs; Freddy is rendered smaller than this in the game.
cell_width,cell_height=192,240
count=math.ceil(cursor/(columns*rows))
atlases=[Image.new('RGBA',(columns*cell_width,rows*cell_height),(0,0,0,0)) for _ in range(count)]
index=0
for clip in source['clips']:
 for i in range(clip['frames']):
  path=frames/f"{clip['name']}-{i:02}.png"
  with Image.open(path) as frame:
   assert frame.mode=='RGBA' and frame.size==(256,320),path
   local=index%(columns*rows);tile=frame.resize((cell_width,cell_height),Image.Resampling.LANCZOS)
   atlases[index//(columns*rows)].paste(tile,((local%columns)*cell_width,(local//columns)*cell_height))
  index+=1
out=root/'pkg/web/static/sprites';out.mkdir(parents=True,exist_ok=True)
for i,atlas in enumerate(atlases):atlas.save(out/f'freddy-capas-v2-{i}.png',optimize=True)
data={'columns':columns,'rows':rows,'atlasCount':count,'clips':clips,'anchors':source['anchors'],'hips':source['hips']}
js='/* Atlas and hand anchors generated from the editable Blender rig. */\n(function(g){g.FREDDY_LAYERS_V2='+json.dumps(data,separators=(',',':'))+';})(typeof window!=="undefined"?window:globalThis);\n'
(root/'pkg/web/static/js/freddyCapasV2.js').write_text(js)
print(f'{cursor} fotogramas, {count} atlas, anclajes y metadatos empaquetados')
