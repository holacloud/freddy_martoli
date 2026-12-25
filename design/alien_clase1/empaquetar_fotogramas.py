"""Pack the twelve Blender renders into the atlas used by the game."""
from pathlib import Path
from PIL import Image

root=Path(__file__).resolve().parents[2]
frames=Path(__file__).parent/'fotogramas'
out=root/'pkg/web/static/sprites/alien-clase-1.png'
atlas=Image.new('RGBA',(1024,768),(0,0,0,0))
images=[]
for i in range(12):
    with Image.open(frames/f'patrullar-{i:02}.png') as source:
        frame=source.convert('RGBA')
    if frame.size!=(256,256):
        raise ValueError(f'Unexpected frame size: {frame.size}')
    atlas.paste(frame,((i%4)*256,(i//4)*256))
    images.append(frame)
atlas.save(out,optimize=True)
images[0].save(Path(__file__).parent/'medusa-patrullar.gif',save_all=True,
               append_images=images[1:],duration=83,loop=0,disposal=2)
print(f'Guardados 12 fotogramas en {out}')
