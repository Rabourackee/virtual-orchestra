# 生成乐师人物：身体、皮肤、礼服、头发、骨骼、张嘴和眨眼的形变，导出 GLB
# blender -b -P blender/people.py -- <编号,编号...>
import bpy, sys, os, json, random, math
from bl_ext.user_default.mpfb.services.locationservice import LocationService
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.clothesservice import ClothesService
from bl_ext.user_default.mpfb.entities.clothes.mhclo import Mhclo
ROOT=r"D:/Documents/Claude project files/管弦乐团"; D=LocationService.get_user_data(); OUT=ROOT+"/app/assets/people"; os.makedirs(OUT,exist_ok=True)
def P(kind,name,ext):
    import glob
    g=sorted(glob.glob(os.path.join(D,kind,name,"*."+ext))); assert g,(kind,name,ext); return g[0]
M=lambda **k:dict(dict(suit="toigo_suit_with_dinner_jacket",shoes="shoes03",hair="short02",skin="toigo_light_skin_male_bronze",brow="eyebrow001"),**k)
W=lambda **k:dict(dict(suit="toigo_female_suit",shoes="toigo_flats",hair="toigo_blunt_bob",skin="toigo_light_skin_with_natural_makeup",brow="eyebrow005"),**k)
C={
 'm1':M(tint=(0.16, 0.1, 0.06),g=1,age=.52,w=.5,mu=.5,h=.55,race=(0,0,1)),
 'm2':M(tint=(0.42, 0.41, 0.4),g=1,age=.72,w=.62,mu=.45,h=.5,race=(0,0,1),hair="short04",skin="onlytheghosts_old_eurasian_male",suit="toigo_suit_with_jacket_and_bowtie",glasses="kwnet_at_optical_glasses"),
 'm3':M(tint=(0.05, 0.045, 0.045),g=1,age=.46,w=.45,mu=.5,h=.5,race=(1,0,0),hair="short03",skin="toigo_light_skin_male_bronze"),
 'm4':M(tint=(0.09, 0.085, 0.085),g=1,age=.6,w=.68,mu=.5,h=.58,race=(0,.95,.05),hair="short01",skin="mindfront_skin_male_african_middleage",suit="toigo_suit_with_jacket_and_bowtie"),
 'm5':M(tint=(0.3, 0.2, 0.11),g=1,age=.66,w=.58,mu=.55,h=.62,race=(0,0,1),hair="short01",skin="jartur69_middleage_slavic_male_with_genitals_and_beard"),
 'm6':M(tint=(0.07, 0.05, 0.04),g=1,age=.42,w=.4,mu=.45,h=.52,race=(.5,0,.5),hair="culturalibre_hair_02",skin="toigo_light_skin_male_bronze",suit="toigo_suit_with_jacket_and_bowtie"),
 'f1':W(tint=(0.28, 0.17, 0.09),g=0,age=.46,w=.45,mu=.45,h=.5,race=(0,0,1)),
 'f2':W(tint=(0.045, 0.04, 0.04),g=0,age=.45,w=.42,mu=.42,h=.45,race=(1,0,0),hair="ponytail01",skin="onlytheghosts_young_eurasian_female",suit="toigo_female_suit_2"),
 'f3':W(tint=(0.4, 0.31, 0.2),g=0,age=.62,w=.58,mu=.42,h=.5,race=(0,0,1),hair="toigo_curled_under_bob",skin="onlytheghosts_middle_aged_eurasian_female"),
 'f4':W(tint=(0.05, 0.04, 0.035),g=0,age=.5,w=.52,mu=.48,h=.52,race=(0,.9,.1),hair="rehmanpolanski_hair_bun_brown",skin="callharvey3d_midtoned_female",suit="toigo_female_suit_2"),
 'f5':W(tint=(0.36, 0.15, 0.06),g=0,age=.5,w=.5,mu=.4,h=.55,race=(0,0,1),hair="long01",skin="toigo_light_skin_female_ginger"),
 'f6':W(tint=(0.14, 0.08, 0.05),g=0,age=.48,w=.48,mu=.42,h=.55,race=(0,0,1),hair="rehmanpolanski_hair_bun_brown",skin="toigo_light_skin_with_makeup",suit="toigo_halter_dress_with_fluted_skirt",shoes="toigo_flats"),   # 独唱女高音
}
MORPH={'jawOpen':'faceunits/jawOpen','blinkL':'faceunits/eyeBlinkLeft','blinkR':'faceunits/eyeBlinkRight','pucker':'faceunits/mouthPucker','browUp':'faceunits/browInnerUp'}
TEX={"toigo_suit_with_dinner_jacket":"dinner","toigo_suit_with_jacket_and_bowtie":"bowtie","toigo_female_suit":"fem1","toigo_female_suit_2":"fem2","toigo_halter_dress_with_fluted_skirt":"gown"}
def dress(o,name):
    """换成黑礼服贴图，布料哑光"""
    for m in o.data.materials:
        m.name="cloth"; m.use_backface_culling=False
        nt=m.node_tree; pb=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
        if name in TEX:
            im=bpy.data.images.load(f"{ROOT}/blender/tex/{TEX[name]}.png"); t=nt.nodes.new('ShaderNodeTexImage'); t.image=im
            for l in list(pb.inputs['Base Color'].links): nt.links.remove(l)
            nt.links.new(t.outputs['Color'],pb.inputs['Base Color'])
        for k,v in(('Roughness',.88 if name in TEX else .35),('Metallic',0),('Alpha',1),('Specular IOR Level',.3)):
            for l in list(pb.inputs[k].links): nt.links.remove(l)
            pb.inputs[k].default_value=v
def lod(src,ratio,mats=None):
    """减面的远景版本；形变按最近的原顶点插值过来"""
    from mathutils.kdtree import KDTree
    me=src.data.copy(); o=bpy.data.objects.new(src.name+"_lod",me); bpy.context.collection.objects.link(o)
    for g in src.vertex_groups: o.vertex_groups.new(name=g.name)
    sk=src.data.shape_keys; names=[]; 
    if sk:
        names=[k.name for k in sk.key_blocks[1:]]; B=[v.co.copy() for v in sk.key_blocks[0].data]; DL={n:[a.co-b0 for a,b0 in zip(sk.key_blocks[n].data,B)] for n in names}
        o.shape_key_clear(); [setattr(v,'co',c0) for v,c0 in zip(me.vertices,B)]; kd=KDTree(len(B)); [kd.insert(c,i) for i,c in enumerate(B)]; kd.balance()
    d=o.modifiers.new("d",'DECIMATE'); d.ratio=ratio; d.use_collapse_triangulate=True
    if False:
        hv=o.vertex_groups.new(name="_keep"); hz=max(v.co.z for v in me.vertices); wx=max(v.co.x for v in me.vertices)-.19
        for v in me.vertices: hv.add([v.index],.0 if v.co.z>hz-.25 and v.co.y<.03 else .0 if abs(v.co.x)>wx else 1.0,'REPLACE')
        d.vertex_group="_keep"; d.vertex_group_factor=1
    dg=bpy.context.evaluated_depsgraph_get(); nm=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); o.modifiers.clear(); o.data=nm
    if "_keep" in o.vertex_groups: o.vertex_groups.remove(o.vertex_groups["_keep"])
    if names:
        o.shape_key_add(name="Basis"); near=[kd.find_n(v.co,3) for v in nm.vertices]
        for n in names:
            k=o.shape_key_add(name=n,from_mix=False); k.value=0
            for i,q in enumerate(near):
                w=[1/(x[2]+1e-5) for x in q]; S=sum(w); k.data[i].co=nm.vertices[i].co+sum((DL[n][x[1]]*(y/S) for x,y in zip(q,w)),start=DL[n][0]*0)
    a=o.modifiers.new("Armature",'ARMATURE'); a.object=next(m.object for m in src.modifiers if m.type=='ARMATURE'); o.parent=src.parent; o.matrix_parent_inverse=src.matrix_parent_inverse.copy(); o.matrix_local=src.matrix_local.copy()
    return o
def make(key,c):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import addon_utils
    addon_utils.enable("bl_ext.user_default.mpfb")
    macro=TargetService.get_default_macro_info_dict(); macro.update(gender=c['g'],age=c['age'],muscle=c['mu'],weight=c['w'],height=c['h'],proportions=.6); macro['race']=dict(asian=c['race'][0],african=c['race'][1],caucasian=c['race'][2])
    b=HumanService.create_human(macro_detail_dict=macro)
    # 面部细节随机，避免每个人长得一样
    R=random.Random(key); tr=LocationService.get_mpfb_data("targets")
    for t in ["nose/nose-hump-incr","nose/nose-width1-incr","nose/nose-scale-vert-incr","chin/chin-width-incr","chin/chin-height-incr","head/head-oval","head/head-square","head/head-rectangular","mouth/mouth-scale-horiz-incr","eyes/l-eye-scale-decr","cheek/l-cheek-bones-incr","forehead/forehead-scale-vert-incr"]:
        if c["g"]==0 and any(x in t for x in("square","chin-width","rectang","hump")): continue
        for ext in(".target.gz",".target"):
            f=os.path.join(tr,t+ext)
            if os.path.exists(f):
                v=R.random()*.55
                TargetService.load_target(b,f,weight=v)
                if '/l-' in t:
                    TargetService.load_target(b,f.replace('/l-','/r-').replace('\\l-','\\r-'),weight=v)
                break
        else: print("missing",t)
    # 骨骼先于衣服，衣服会自动取得权重
    rig=HumanService.add_builtin_rig(b,"game_engine")
    HumanService.set_character_skin(P("skins",c['skin'],"mhmat"),b,skin_type="GAMEENGINE",material_instances=False)
    def add(kind,name,t):
        f=P(kind,name,"mhclo"); o=HumanService.add_mhclo_asset(f,b,asset_type=t,subdiv_levels=0,material_type="GAMEENGINE"); o['src']=f; o['part']=t; return o
    parts=[add("eyes","high-poly","Eyes"),add("teeth","teeth_base","Teeth"),add("tongue","tongue01","Tongue"),add("eyebrows",c['brow'],"Eyebrows"),add("eyelashes","eyelashes01","Eyelashes"),add("clothes",c['suit'],"Clothes"),add("clothes",c['shoes'],"Clothes"),add("hair",c['hair'],"Hair")]
    if c.get('glasses'): parts.append(add("clothes",c['glasses'],"Clothes"))
    # 表情形变：在身体上加载目标，再把附件重新贴合一次，取差值
    TargetService.bake_targets(b)
    base={o:[v.co.copy() for v in o.data.vertices] for o in parts}; keys={}
    face=[o for o in parts if o['part'] in("Teeth","Tongue","Eyelashes","Eyes","Eyebrows")]
    b.shape_key_add(name="Basis")
    for n,t in MORPH.items():
        f=os.path.join(D,"targets",t+".target"); TargetService.load_target(b,f,weight=1.0,name=n)
    for n in MORPH:
        for k in b.data.shape_keys.key_blocks[1:]: k.value=1.0 if k.name==n else 0.0
        for o in face:
            mh=Mhclo(); mh.load(o['src']); mh.clothes=o; ClothesService.fit_clothes_to_human(o,b,mh); keys[(o,n)]=[v.co.copy() for v in o.data.vertices]
            for v,co in zip(o.data.vertices,base[o]): v.co=co
    for k in b.data.shape_keys.key_blocks[1:]: k.value=0
    for o in face:
        o.shape_key_add(name="Basis")
        for n in MORPH:
            k=o.shape_key_add(name=n,from_mix=False); k.value=0
            for i,co in enumerate(keys[(o,n)]): k.data[i].co=co
    # 删掉辅助几何和被衣服盖住的皮肤（根据遮罩修改器）
    for o in [b]+parts:
        kill=set()
        for m in list(o.modifiers):
            if m.type=='MASK':
                gi=o.vertex_groups[m.vertex_group].index if m.vertex_group else -1
                for v in o.data.vertices:
                    inn=any(g.group==gi and g.weight>m.threshold for g in v.groups)
                    if inn==m.invert_vertex_group: kill.add(v.index)
                o.modifiers.remove(m)
            elif m.type!='ARMATURE': o.modifiers.remove(m)
        if kill:
            import bmesh
            bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in kill],context='VERTS'); bm.to_mesh(o.data); bm.free()
        for p in o.data.polygons: p.use_smooth=True
    b.name="body"; n=len(b.data.polygons)
    for o in parts: o.name=o['part'].lower()+"_"+os.path.basename(os.path.dirname(o['src']))
    for o in parts:
        if 'glasses' in o.name:
            for m in o.data.materials: m.name="glasses"
        elif o['part']=='Clothes': dress(o,os.path.basename(os.path.dirname(o['src'])))
        else:
            for m in o.data.materials: m.name=o['part'].lower()
    for m in b.data.materials: m.name="skin"; m.use_backface_culling=True
    if c['g']==0 and key!='f6':   # 女乐师的黑丝袜
        h=bpy.data.materials.new("hose"); h.use_nodes=True; q=next(n for n in h.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); q.inputs['Base Color'].default_value=(.012,.011,.012,1); q.inputs['Roughness'].default_value=.6
        b.data.materials.append(h); lim=max(v.co.z for v in b.data.vertices)*.5; ks=set(v.index for v in b.data.vertices if v.co.z<lim and any(b.vertex_groups[g.group].name[:4] in('thig','calf','foot','ball') and g.weight>.3 for g in v.groups))
        for f in b.data.polygons:
            if all(i in ks for i in f.vertices): f.material_index=len(b.data.materials)-1
    for o in parts:
        if 'flats' in o.name or 'flats' in o['src']:
            for m in o.data.materials:
                q=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
                for l in list(q.inputs['Base Color'].links): m.node_tree.links.remove(l)
                q.inputs['Base Color'].default_value=(.012,.012,.012,1)
    import numpy as np
    for o in parts:   # 头发和眉毛：去掉原色，按人染成自然发色
        if o['part'] not in("Hair","Eyebrows"): continue
        for m in o.data.materials:
            for nd in m.node_tree.nodes:
                if nd.type=='TEX_IMAGE' and nd.image and any(l.to_socket.name=='Base Color' for l in nd.outputs['Color'].links):
                    im=nd.image; a=np.empty(len(im.pixels),'f'); im.pixels.foreach_get(a); a=a.reshape(-1,4); l=a[:,:3].max(1)*.35+a[:,:3].min(1)*.65
                    mk=a[:,3]>.4; l=l/max(1e-3,np.percentile(l[mk],60)) if mk.any() else l
                    a[:,:3]=np.clip(np.clip(l,.25,1.9)[:,None]*np.array(c['tint']),0,1); im.pixels.foreach_set(a.ravel()); im.update(); im.pack()
    # 贴图缩小
    for im in bpy.data.images:
        if im.size[0]>1024: im.scale(1024,int(1024*im.size[1]/im.size[0]))
    info={o.name:[len(o.data.polygons),[m.name for m in o.data.materials]] for o in [b]+parts}
    print("PEOPLE",key,json.dumps(info),[tuple(round(x,2) for x in b.dimensions)],len(rig.data.bones))
    def out(objs,name):
        bpy.ops.object.select_all(action='DESELECT')
        for o in [rig]+objs: o.hide_set(False); o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=f"{OUT}/{name}.glb",export_format='GLB',use_selection=True,export_apply=False,export_animations=False,export_morph=True,export_morph_normal=False,export_skins=True,export_image_format='WEBP',export_image_quality=82,export_yup=True,export_def_bones=False)
        print("SIZE",name,os.path.getsize(f"{OUT}/{name}.glb")//1024,"KB",sum(len(p.vertices)-2 for o in objs for p in o.data.polygons),"tris")
    full=list(parts)
    for i,o in enumerate(parts):   # 近景版也不用超过 16000 面的衣服
        t=sum(len(p.vertices)-2 for p in o.data.polygons)
        if o['part'] in('Clothes','Hair') and t>16000: full[i]=lod(o,16000/t)
    if 'lo' not in sys.argv: out([b]+full,key)
    tri=lambda o:sum(len(p.vertices)-2 for p in o.data.polygons)
    goal={'Clothes':1500,'Hair':620,'Eyes':110,'Eyebrows':60,'Teeth':120,'Tongue':24}
    L=[lod(b,min(1,2900/tri(b)))]
    for o in parts:
        if o['part'] in('Eyelashes','Teeth'): continue
        g=goal[o['part']]
        if 'shoes' in o.name or 'flats' in o.name: g=150
        if 'glasses' in o.name: g=260
        L.append(lod(o,min(1,g/tri(o))))
    for im in bpy.data.images:
        if im.size[0]>512: im.scale(512,int(512*im.size[1]/im.size[0]))
    for o in L: print("  lod",o.name,tri(o))
    out(L,key+"_lo")
if __name__=="__main__":
    for k in sys.argv[sys.argv.index('--')+1].split(','): make(k,C[k])
