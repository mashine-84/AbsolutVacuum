# Alien, Räume und Einrichtung in Blender bauen -> public/modelle/objekte.bin (Ecken, Normalen, Farben mit gebackenem Schatten).
# Aufruf: python3 werkstatt/objekte.py [--blend]   (--blend legt zusätzlich werkstatt/objekte.blend zum Ansehen in Blender ab)
import sys, math, json, struct, time, os, bpy, bmesh, numpy as np
from mathutils import Euler
from figurenbau import E, K, Q, Ring, Dreh, hx, smin, smax, welle, marching_cubes
AUS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','modelle','')
ST='#2f6b57';STH='#4a8f77';STD='#1d4638';MET='#93b8a8';METD='#5a7568';ROT='#d9442f';BIER='#eda321';GLAS='#a8620c';SCHAUM='#f6ecd6';SCHW='#14201c';HOLZ='#8a5a30'

# ---- Bausteine: Achsen wie im Spiel (y oben, z nach vorn) ----
def B(x,y,z,b,h,t,c,rund=.03,w=(0,0,0)):return('box',(x,y,z),(b,h,t),c,rund,w)            # Mitte unten, Breite/Höhe/Tiefe
def Z(x,y,z,r,h,c,rund=.02,w=(0,0,0),r2=None,n=24):return('zyl',(x,y,z),(r,h,r2),c,rund,w,n)  # Mitte unten
def S(formen,k_=None,c=None,h=.03,ziel=1500,ab=()):return('sdf',formen,k_,c,h,ziel,ab)

def flasche(x,y,z,c=GLAS,s=1):return[Z(x,y,z,.045*s,.17*s,c,.012,n=10),Z(x,y+.17*s,z,.018*s,.08*s,c,.004,n=8),Z(x,y+.25*s,z,.022*s,.02*s,SCHAUM,.004,n=8)]
def kiste(x,z,s,c=HOLZ,y=0,dreh=0):return[B(x,y,z,s,s*.8,s,c,.03,(0,dreh,0)),B(x,y+s*.3,z,s*1.03,s*.12,s*1.03,SCHW,.01,(0,dreh,0))]
def bett(x,z,c):return[B(x,0,z,.8,.22,1.5,STD),B(x,.2,z,.72,.14,1.4,SCHAUM,.06),B(x,.3,z+.2,.75,.08,.95,c,.035),B(x,.3,z-.5,.5,.11,.26,'#cfd8cf',.05),B(x,0,z-.74,.82,.62,.07,MET,.02)]

OBJ={}
# Boden, Wände: Breite 1.3, damit vier auf eine Raumbreite von 5.2 passen
OBJ['boden']=[B(0,-.16,0,1.28,.16,1.28,'#3a4644',.025),B(-.3,0,0,.03,.006,1.0,'#252e2d',0),B(.3,0,0,.03,.006,1.0,'#252e2d',0)]+[Z(x,-.004,z,.035,.014,MET,.004,n=8) for x in(-.54,.54) for z in(-.54,.54)]
OBJ['gitter']=[B(0,-.16,0,1.28,.1,1.28,SCHW,.01),B(0,-.08,-.6,1.28,.08,.08,STH,.02),B(0,-.08,.6,1.28,.08,.08,STH,.02),B(-.6,-.08,0,.08,.08,1.2,STH,.02),B(.6,-.08,0,.08,.08,1.2,STH,.02)]+[B(0,-.06,-.48+i*.16,1.16,.05,.05,METD,.01) for i in range(7)]
OBJ['wand']=[B(0,-.16,0,1.3,1.86,.16,ST,.02),B(0,.12,.085,1.1,.62,.05,STH,.035),B(0,.92,.085,1.1,.4,.05,STD,.035),B(0,1.62,.02,1.3,.12,.24,MET,.03),B(0,-.02,.1,1.3,.1,.1,METD,.03),Z(-.62,1.45,.16,.05,1.24,METD,.01,(0,0,-math.pi/2),n=12)]
OBJ['wandlampe']=[B(0,1.3,.13,.62,.16,.1,MET,.03),B(0,1.33,.18,.5,.09,.05,SCHAUM,.02)]
OBJ['bruestung']=[B(0,-.16,0,1.3,.5,.14,ST,.025),B(0,.32,0,1.3,.07,.2,MET,.025)]
OBJ['pfosten']=[B(0,-.16,0,.34,1.02,.34,STH,.05),B(0,.84,0,.4,.1,.4,MET,.035),B(0,.94,0,.16,.07,.16,ROT,.03)]
OBJ['steg']=[B(0,-.16,0,1.0,.12,1.5,STD,.02)]+[B(0,-.05,-.6+i*.2,.92,.04,.07,METD,.01) for i in range(7)]+[B(s*.53,-.16,0,.1,.34,1.5,MET,.03) for s in(1,-1)]
OBJ['deckel']=[B(0,0,0,5.3,.16,4.0,'#16382d',.05),B(0,.14,0,4.7,.05,.5,'#1f4a3b',.02),B(0,.14,-1.2,4.7,.05,.5,'#1f4a3b',.02),B(0,.14,1.2,4.7,.05,.5,'#1f4a3b',.02)]+[Z(x,.15,z,.09,.05,METD,.015,n=10) for x in(-2.4,2.4) for z in(-1.75,1.75)]
# Einrichtung
OBJ['lager']=kiste(-2.0,-1.25,.85)+kiste(-1.15,-1.4,.65,ST)+kiste(-1.9,-1.35,.6,HOLZ,.7,.3)+kiste(2.0,-1.2,.9,HOLZ)+kiste(1.95,-1.25,.55,ROT,.74,-.25)+kiste(2.1,1.2,.6,ST,0,.4)+sum([flasche(-1.35+i*.13,.53,-1.35) for i in range(3)],[])
def regal(x):
    o=[B(x+s*.52,0,-1.55,.07,1.45,.4,MET,.02) for s in(1,-1)]
    for j,y in enumerate((.12,.55,.98)):
        o+=[B(x,y,-1.55,1.05,.05,.42,METD,.012)]
        for i in range(6):
            if (i*7+j*3+int(x>0))%5:o+=flasche(x-.4+i*.16,y+.05,-1.5,[GLAS,GLAS,'#2f7a4a'][(i+j)%3],1.15)
    return o
OBJ['kuehl']=regal(-1.75)+regal(0)+regal(1.75)
OBJ['maschine']=[B(-1.7,0,-1.2,1.35,.3,1.0,STD),Z(-1.7,.3,-1.2,.42,.8,STH,.05),Z(-1.7,1.1,-1.2,.3,.16,MET,.03),Z(-1.7,.55,-1.2,.46,.08,ROT,.02),Z(-1.0,.35,-1.2,.09,1.2,METD,.02,(0,0,-math.pi/2)),B(.7,0,-1.35,1.5,1.0,.6,ST,.05),B(.7,.55,-1.04,1.2,.32,.04,SCHW,.015),B(2.1,0,-1.3,.7,1.3,.7,STD,.05)]+[Z(.25+i*.3,.71,-1.03,.09,.04,[SCHAUM,BIER,SCHAUM,ROT][i],.01,(math.pi/2,0,0),n=16) for i in range(4)]+[Z(2.1+s*.18,1.3,-1.3,.07,.35,METD,.02) for s in(1,-1)]
OBJ['hebel']=[B(0,0,0,.42,.5,.34,STD,.04),B(0,.5,0,.3,.04,.24,MET,.015),Z(0,.5,0,.035,.55,MET,.01,(-.5,0,0),n=10),Z(0,.96,-.27,.09,.13,ROT,.04,(-.5,0,0),n=14)]
OBJ['schleuse']=[Z(-.0,.72,-1.8,.82,.16,MET,.05,(math.pi/2,0,0)),Z(0,.72,-1.72,.64,.14,STH,.05,(math.pi/2,0,0)),Z(0,.72,-1.6,.13,.12,ROT,.03,(math.pi/2,0,0))]+[B(math.sin(a)*.3,.72+math.cos(a)*.3-.3,-1.56,.07,.6,.07,MET,.025,(0,0,-a)) for a in(0,math.pi/3,-math.pi/3)]+[B(1.9,0,-1.45,.8,.9,.5,ST,.05),B(1.9,.62,-1.18,.55,.2,.04,BIER,.01)]+[B(-2.35,0,.3,.1,.9,.1,MET,.02),B(-1.95,0,-1.4,.6,1.35,.55,STD,.05),B(-1.95,.2,-1.11,.42,1.0,.03,STH,.015)]
OBJ['gang']=[Z(-2.6,1.05,-1.72,.09,5.2,METD,.02,(0,0,-math.pi/2)),Z(-2.6,.8,-1.72,.06,5.2,BIER,.02,(0,0,-math.pi/2)),B(-1.6,0,-1.5,.9,.4,.45,STH,.05),B(1.8,0,-1.5,.6,.85,.4,ROT,.05),B(1.8,.45,-1.28,.34,.24,.03,SCHAUM,.01)]
OBJ['bar']=[B(.6,0,-.95,2.6,.82,.5,HOLZ,.04),B(.6,.82,-.95,2.8,.1,.66,'#b57a42',.04),B(.6,.14,-.68,2.5,.05,.05,MET,.02),B(.6,0,-1.7,2.6,.5,.3,STD,.03),B(.6,.95,-1.72,2.6,.06,.28,MET,.015),Z(.2,.92,-1.0,.05,.42,MET,.015),Z(.2,1.3,-1.0,.045,.34,MET,.01,(math.pi/2,0,0)),Z(.55,.92,-1.0,.05,.42,MET,.015),Z(.55,1.3,-1.0,.045,.34,MET,.01,(math.pi/2,0,0)),Z(-1.75,0,-1.15,.42,1.0,HOLZ,.1),Z(-1.75,.2,-1.15,.44,.07,MET,.015),Z(-1.75,.75,-1.15,.44,.07,MET,.015)]+sum([flasche(-.45+i*.23,1.01,-1.7,[GLAS,'#2f7a4a',GLAS,SCHAUM][i%4],1.2) for i in range(9)],[])+sum([[Z(x,0,-.2,.05,.5,MET,.01,n=10),Z(x,0,-.2,.2,.04,METD,.015,n=16),Z(x,.5,-.2,.2,.1,ROT,.04,n=18)] for x in(-.2,.6,1.4)],[])+[Z(1.35,.92,-.9,.08,.22,BIER,.01,n=14),Z(1.35,1.13,-.9,.085,.05,SCHAUM,.02,n=14)]
OBJ['aufzug']=[Z(0,0,0,1.75,.05,STD,.02,n=40),Z(0,.04,0,1.6,.03,STH,.01,n=40)]+[B(x,.07,z,.12,.02,.55,SCHAUM,.005,(0,w,0)) for z in(-.75,.1) for x,w in((-.2,-.785),(.2,.785))]+[B(s*2.2,0,-1.6,.35,1.6,.35,MET,.05) for s in(1,-1)]+[B(0,1.45,-1.6,4.4,.25,.35,MET,.05),B(0,1.5,-1.41,1.0,.14,.03,BIER,.01)]
OBJ['kranken']=bett(-1.95,-1.0,'#7fb7a6')+bett(1.95,-1.0,'#7fb7a6')+[B(0,0,-1.6,1.1,.85,.4,SCHAUM,.04),B(0,.35,-1.38,.34,.1,.03,ROT,.01),B(0,.23,-1.38,.1,.34,.03,ROT,.01),Z(-1.2,0,-1.5,.03,1.4,MET,.01,n=10),Z(-1.2,1.1,-1.42,.09,.24,BIER,.03,n=14),Z(-1.2,0,-1.5,.18,.04,METD,.01,n=16)]
OBJ['quartier']=bett(-2.05,-1.0,ROT)+bett(-1.0,-1.0,STH)+bett(1.0,-1.0,STH)+bett(2.05,-1.0,ROT)+[B(0,0,-1.55,.62,1.25,.5,METD,.04),B(0,.1,-1.29,.5,1.05,.03,STH,.015)]
OBJ['reaktor']=[Z(0,0,0,.95,.2,STD,.04,n=36),Z(0,.2,0,.72,.16,MET,.04,n=36),Z(0,1.62,0,.5,.18,MET,.04,n=36)]+[B(math.sin(a)*.62,.3,math.cos(a)*.62,.13,1.4,.13,STH,.04,(0,a,0)) for a in(math.pi*.25,math.pi*.75,-math.pi*.25,-math.pi*.75)]
OBJ['kernkammer']=[B(-2.1,0,-1.4,.8,1.3,.6,ST,.05),B(-2.1,.7,-1.08,.6,.35,.03,BIER,.01),B(2.1,0,-1.4,.8,1.3,.6,ST,.05),B(2.1,.7,-1.08,.6,.35,.03,BIER,.01)]
OBJ['energiekern']=[Z(0,0,0,.17,.1,MET,.03),Z(0,.1,0,.12,.3,SCHAUM,.05),Z(0,.4,0,.17,.1,MET,.03),Z(0,.19,0,.135,.12,ROT,.02)]
OBJ['riss']=[S([(K([-.5,.75,0],[-.12,1.0,0],.02,.07),.02,SCHW),(K([-.12,1.0,0],[.1,.72,0],.07,.08),.02,SCHW),(K([.1,.72,0],[.5,1.12,0],.08,.015),.02,SCHW),(K([.0,.86,0],[.12,1.3,0],.06,.012),.02,SCHW)],h=.02,ziel=500)]
OBJ['rohr']=[Z(-.6,.9,0,.1,.5,METD,.02,(0,0,-math.pi/2)),Z(.14,.9,0,.1,.5,METD,.02,(0,0,-math.pi/2)),Z(-.12,.9,0,.14,.07,ROT,.02,(0,0,-math.pi/2)),Z(.07,.9,0,.14,.07,ROT,.02,(0,0,-math.pi/2))]
OBJ['sicherung']=[B(0,.45,0,.6,.8,.16,STD,.03),B(0,.5,.09,.5,.7,.02,SCHW,.01),B(.42,.45,.1,.6,.8,.05,STH,.02,(0,-1.0,0))]+[B(-.14+i*.14,.6,.12,.06,.2,.05,[ROT,BIER,ROT][i],.01) for i in range(3)]
# Brutkammer: glasige Eier in einem Nest aus Schleim
EI='#8f9b76';SCHL='#27392c'
nest=[(E([x,.0,z],[r*1.5,.12,r*1.5]),.25,SCHL) for x,z,r in((-1.9,-1.1,.5),(-1.1,-1.45,.35),(1.8,-1.2,.55),(2.2,.6,.4),(-2.2,.7,.35),(.2,-1.6,.3))]
eier=[(E([x,y,z],[r*.72,r,r*.72],[w,0,w]),.09,EI) for x,y,z,r,w in((-1.9,.5,-1.1,.52,.1),(-1.3,.34,-1.4,.36,-.2),(-2.25,.3,-.55,.32,.2),(1.8,.55,-1.2,.58,-.1),(2.25,.35,-.6,.38,.2),(1.15,.27,-1.5,.3,.1),(2.2,.3,.65,.34,0),(-2.2,.27,.75,.3,0),(.25,.25,-1.6,.28,0))]
OBJ['brut']=[S(nest+eier+[(K([-1.9,.1,-1.1],[-2.5,1.4,-1.75],.09,.04),.2,SCHL),(K([1.8,.1,-1.2],[2.5,1.5,-1.75],.1,.04),.2,SCHL),(K([.25,.1,-1.6],[.6,1.2,-1.85],.06,.03),.2,SCHL)],h=.045,ziel=5000)]
# ---- Das Alien: ein durstiges Tiefseetier. Flacher Panzer, Fühler statt Augen, ein Rüssel. Den Sack auf dem Rücken setzt das Spiel ein, er füllt sich. ----
AS='#1b2f2b';AH='#c9c6a2';AR='#7d3b34'
teile=[(E([0,0,-.1],[.62,.2,.8]),.12,AS),(E([0,.03,.72],[.4,.17,.36]),.12,AS),(E([0,-.12,-.05],[.5,.16,.72]),.06,AH),(E([0,-.1,.75],[.3,.12,.3]),.06,AH)]
teile+=[(K([s*.12,.1,-.75+i*.3],[s*.6,.05,-.82+i*.3],.07,.03),.06,AS) for i in range(6) for s in(1,-1)]
teile+=[(K([s*.62,-.02,-.7+i*.28],[s*.86,.1,-.86+i*.26],.07,.012),.05,AH) for i in range(5) for s in(1,-1)]
teile+=[(K([0,-.06,1.0],[0,.02,1.32],.13,.085),.07,AR),(K([0,.02,1.32],[0,-.12,1.62],.085,.055),.05,AR),(K([0,-.12,1.62],[0,-.42,1.86],.055,.02),.04,AH)]
teile+=[(K([s*.18,.08,.95],[s*(.4+j*.12),.42-j*.16,1.25+j*.05],.035,.02),.03,AR) for j in range(3) for s in(1,-1)]+[(K([s*(.4+j*.12),.42-j*.16,1.25+j*.05],[s*(.42+j*.16),.36-j*.2,1.6],.02,.008),.02,AH) for j in range(3) for s in(1,-1)]
teile+=[(Ring([0,.16,-.25],.42,.06,[math.pi/2,0,0]),.06,AS)]
OBJ['alien']=[S(teile,h=.022,ziel=7000)]
OBJ['bein_oben']=[S([(K([0,0,0],[0,.45,0],.1,.075),.05,AS),(K([0,.45,0],[0,1,0],.075,.06),.05,AS),(K([0,.93,0],[0,1.12,-.1],.05,.008),.04,AH),(K([0,.35,0],[0,.5,-.16],.04,.008),.03,AH),(K([0,.65,0],[0,.8,-.13],.035,.008),.03,AH)],h=.02,ziel=500)]
OBJ['bein_unten']=[S([(K([0,0,0],[0,.4,0],.062,.08),.05,AS),(K([0,.4,0],[0,.8,0],.078,.03),.05,AS),(K([0,.8,0],[0,1,0],.032,.006),.03,AH)]+[(K([0,.2+i*.14,.03],[0,.28+i*.14,.15-i*.015],.022,.005),.03,AH) for i in range(4)],h=.02,ziel=450)]

def neu(name,me,c):
    a=me.color_attributes.new('Farbe','FLOAT_COLOR','CORNER') if 'Farbe' not in me.color_attributes else me.color_attributes['Farbe']
    if c is not None:v=np.tile(np.append(hx(c),1).astype(np.float32),len(me.loops));a.data.foreach_set('color',v)
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return o
def form(t):
    if t[0]=='sdf':
        _,formen,_,_,h,ziel,ab=t
        def feld(q):
            d=None
            for p,k,_ in formen:e=p(q);d=e if d is None else smin(d,e,k)
            return d
        # Hüllkasten grob suchen, dann fein abtasten
        g=np.arange(-3,3.01,.12,np.float32);G=np.stack(np.meshgrid(g,g,g,indexing='ij'),-1);m=np.argwhere(feld(G)<.1);lo=g[m.min(0)]-.18;hi=g[m.max(0)]+.18
        ax=[np.arange(lo[i],hi[i],h,np.float32) for i in range(3)];F=np.stack([feld(np.stack(np.meshgrid([x],ax[1],ax[2],indexing='ij'),-1).astype(np.float32))[0] for x in ax[0]])
        v,f,_,_=marching_cubes(F,0,spacing=(h,h,h));v=(v+lo).astype(np.float32);me=bpy.data.meshes.new('s');me.from_pydata(v.tolist(),[],f[:,::-1].tolist());me.update()
        o=neu('s',me,None);bpy.context.view_layer.objects.active=o;m=o.modifiers.new('d','DECIMATE');m.ratio=min(1,ziel/len(f));bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.modifier_apply(modifier='d')
        me=o.data;p=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',p);p=p.reshape(-1,3);D=np.stack([x(p) for x,_,_ in formen]);C=np.stack([hx(c) for _,_,c in formen]);w=np.exp(-(D-D.min(0))*40);w/=w.sum(0);c=(w[...,None]*C[:,None]).sum(0)*(1+.16*welle(p,14,3)+.06*welle(p,40,5))[:,None]
        l=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',l);a=me.color_attributes['Farbe'] if 'Farbe' in me.color_attributes else me.color_attributes.new('Farbe','FLOAT_COLOR','CORNER');a.data.foreach_set('color',np.c_[np.clip(c,0,1)[l],np.ones(len(l))].astype(np.float32).ravel())
        for q in me.polygons:q.use_smooth=True
        # Außen muss außen sein
        bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();return o
    bm=bmesh.new()
    if t[0]=='box':
        _,p,(b,h,d),c,r,w=t;bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(b,h,d),verts=bm.verts);mitte=(p[0],p[1]+h/2,p[2])
        if r:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(r,min(b,h,d)*.45),segments=2,profile=.6,affect='EDGES')
    else:
        _,p,(ra,h,r2),c,r,w,n=t;bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=ra,radius2=r2 or ra,depth=h);bmesh.ops.rotate(bm,matrix=Euler((-math.pi/2,0,0)).to_matrix(),verts=bm.verts);mitte=p
        if r:bmesh.ops.bevel(bm,geom=[e for e in bm.edges if len(e.link_faces)==2 and any(len(f.verts)>4 for f in e.link_faces)],offset=min(r,h*.45,ra*.45),segments=2,profile=.6,affect='EDGES')
        bmesh.ops.translate(bm,vec=(0,h/2,0),verts=bm.verts)   # dreht um den Fußpunkt
    bmesh.ops.rotate(bm,matrix=Euler(w).to_matrix(),verts=bm.verts);bmesh.ops.translate(bm,vec=mitte,verts=bm.verts);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new('t');bm.to_mesh(me);bm.free();[setattr(q,'use_smooth',True) for q in me.polygons];return neu('t',me,c)
def baue(name,teile):
    os_=[form(t) for t in teile];bpy.ops.object.select_all(action='DESELECT');[o.select_set(True) for o in os_];bpy.context.view_layer.objects.active=os_[0]
    if len(os_)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.name=name;bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38));bpy.ops.object.convert(target='MESH')
    me=o.data;me.color_attributes.new('Schatten','FLOAT_COLOR','CORNER');me.color_attributes.active_color=me.color_attributes['Schatten'];me.materials.clear();me.materials.append(MAT)
    [x.__setattr__('hide_render',x!=o) for x in bpy.data.objects];bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
    me.calc_loop_triangles();n=len(me.loops);ho=lambda q,a,k:(lambda v:(q.foreach_get(a,v),v)[1].reshape(-1,k))(np.empty(n*k,np.float32))
    li=np.empty(n,np.int32);me.loops.foreach_get('vertex_index',li);co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);P=co.reshape(-1,3)[li];N=ho(me.corner_normals,'vector',3)
    F=ho(me.color_attributes['Farbe'].data,'color',4)[:,:3];A=ho(me.color_attributes['Schatten'].data,'color',4)[:,:1];C=F*(1-(1-np.clip(A,0,1))*.8)
    tr=np.empty(len(me.loop_triangles)*3,np.int32);me.loop_triangles.foreach_get('loops',tr)
    s=np.c_[np.round(P,4),np.round(N,2),np.round(C,2)];_,erst,inv=np.unique(s,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1)
    return dict(name=name,ecken=len(erst),index=len(tr)),b''.join([P[erst].astype('<f4').tobytes(),(np.clip(N[erst],-1,1)*32767).astype('<i2').tobytes(),(np.clip(C[erst],0,1)*255+.5).astype('u1').tobytes()+b'\0'*((-(len(erst)*(6+3)))%4),inv[tr].astype('<u4').tobytes()])
if __name__=='__main__':
    t0=time.time();bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=32;w=bpy.data.worlds.new('w');sc.world=w;w.light_settings.distance=.6;MAT=bpy.data.materials.new('m')
    kopf,roh=[],b''
    for n,t in OBJ.items():k,b=baue(n,t);k['ab']=len(roh);kopf.append(k);roh+=b;print(n,k['ecken'],'Ecken',k['index']//3,'Dreiecke')
    js=json.dumps(kopf).encode();js+=b' '*(-len(js)%4);os.makedirs(AUS,exist_ok=True);open(AUS+'objekte.bin','wb').write(struct.pack('<I',len(js))+js+roh);print((len(js)+len(roh))//1024,'KB',round(time.time()-t0,1),'s')
    if '--blend' in sys.argv:
        for i,n in enumerate(OBJ):o=bpy.data.objects[n];o.location=(i%6*6,0,0);o.rotation_euler=(math.pi/2,0,0);o.location.y=-(i//6)*6
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'objekte.blend'))
