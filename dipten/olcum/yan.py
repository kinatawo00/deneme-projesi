import sys;from PIL import Image
A=[Image.open(f).convert('RGB') for f in sys.argv[2:]];w=Image.new('RGB',(sum(a.width+8 for a in A),max(a.height for a in A)));x=0
for a in A:w.paste(a,(x,0));x+=a.width+8
w.save(sys.argv[1])
