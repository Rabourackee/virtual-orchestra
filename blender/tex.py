# 把素材里的花衣服改成音乐会的黑色礼服；输出到 blender/tex
from PIL import Image,ImageFilter,ImageChops,ImageOps
D="blender/userdata/extensions/.user/user_default/mpfb/data/clothes/"; O="blender/tex/"
load=lambda f:Image.open(D+f).convert("RGB").resize((1024,1024),Image.LANCZOS)
def paint(a,b,boxes,col,k=.5):   # k=布料纹理的强度
    l=a.convert("L"); h=ImageChops.subtract(l,l.filter(ImageFilter.GaussianBlur(12)),1,128)
    for bx in boxes:
        bx=[2*v for v in bx]; r=h.crop(bx)
        b.paste(Image.merge("RGB",[r.point([max(0,min(255,round(255*c*(1+k*(i-128)/40)))) for i in range(256)]) for c in col]),bx[:2])
new=lambda:Image.new("RGB",(1024,1024))
ALL=[(0,0,512,512)]; BLACK=(.085,.085,.095); SATIN=(.13,.13,.145); WHITE=(.93,.93,.92)
a=load("toigo_suit_with_dinner_jacket/SuitDinnerJacket.png"); b=new(); paint(a,b,ALL,BLACK,.3); paint(a,b,[(84,15,163,192)],SATIN,.1)
paint(a,b,[(200,197,342,228),(236,216,308,307),(240,317,302,346)],WHITE,.02); b.save(O+"dinner.png")
a=load("toigo_suit_with_jacket_and_bowtie/SuitBowtie-diff2.png"); b=new(); paint(a,b,ALL,BLACK,.6); paint(a,b,[(382,2,512,115),(430,330,465,380)],WHITE,0); paint(a,b,[(412,118,490,220)],SATIN,.0); b.save(O+"bowtie.png")
a=load("toigo_female_suit/MHSuitsFem-diff.png"); b=new(); paint(a,b,ALL,BLACK,.5); paint(a,b,[(325,5,500,155)],(.10,.10,.11),0)
for bx in((400,152,508,290),(370,286,508,460)): bx=[2*v for v in bx]; b.paste(a.crop(bx),bx[:2])
b.save(O+"fem1.png")
a=load("toigo_female_suit_2/Fsuit2.png"); b=new(); paint(a,b,ALL,BLACK,.5); paint(a,b,[(290,98,400,208),(346,200,418,258),(346,242,464,260)],(.12,.12,.13),.05); paint(a,b,[(420,10,500,140),(420,222,462,240)],SATIN,0); b.save(O+"fem2.png")
n=Image.effect_noise((1024,1024),18); b=new(); paint(n.convert("RGB"),b,ALL,(.30,.02,.05),.25); b.save(O+"gown.png")
