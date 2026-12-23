# Bausteine und Einrichtung der Räume (Einheit 1 = 1,2 m im Spiel, y oben, z nach vorn). Gebaut wird in raeume.py.
import sys, math, json, struct, time, os, bpy, bmesh, numpy as np
from mathutils import Euler, Vector
from figurenbau import E, K, Q, Ring, Dreh, hx, smin, smax, welle, marching_cubes
AUS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','modelle','')
ST='#4c5049';STH='#6b6e64';STD='#2c2f2c';MET='#8a8c86';METD='#4a4d4a';ROT='#7c2618';BIER='#c98a2c';GLAS='#5a3208';SCHAUM='#b3ab95';SCHW='#0e100f';HOLZ='#5a5140';POL='#a39b84';WARN='#a8791c'

# ---- Bausteine: Achsen wie im Spiel (y oben, z nach vorn) ----
def B(x,y,z,b,h,t,c,rund=.03,w=(0,0,0),mat=0):return('box',(x,y,z),(b,h,t),c,rund,w,mat)            # Mitte unten, Breite/Höhe/Tiefe
def Z(x,y,z,r,h,c,rund=.02,w=(0,0,0),r2=None,n=24):return('zyl',(x,y,z),(r,h,r2),c,rund,w,n)  # Mitte unten
def S(formen,k_=None,c=None,h=.03,ziel=1500,ab=()):return('sdf',formen,k_,c,h,ziel,ab)

def flasche(x,y,z,c=GLAS,s=1):return[Z(x,y,z,.045*s,.17*s,c,.012,n=10),Z(x,y+.17*s,z,.018*s,.08*s,c,.004,n=8),Z(x,y+.25*s,z,.022*s,.02*s,SCHAUM,.004,n=8)]
def kiste(x,z,s,c=HOLZ,y=0,dreh=0):return[B(x,y,z,s,s*.8,s,c,.03,(0,dreh,0)),B(x,y+s*.3,z,s*1.03,s*.12,s*1.03,SCHW,.01,(0,dreh,0))]
def bett(x,z,c):return[B(x,0,z,.8,.22,1.5,STD),B(x,.2,z,.72,.14,1.4,SCHAUM,.06),B(x,.3,z+.2,.75,.08,.95,c,.035),B(x,.3,z-.5,.5,.11,.26,'#cfd8cf',.05),B(x,0,z-.74,.82,.62,.07,MET,.02)]

LAUF_=(math.pi/2,0,0)
OBJ={}
# Einrichtung
OBJ['lager']=kiste(-2.0,-1.25,.85)+kiste(-1.15,-1.4,.65,ST)+kiste(-1.9,-1.35,.6,HOLZ,.7,.3)+kiste(2.0,-1.2,.9,HOLZ)+kiste(1.95,-1.25,.55,ROT,.74,-.25)+kiste(2.1,1.2,.6,ST,0,.4)+sum([flasche(-1.35+i*.13,.53,-1.35) for i in range(3)],[])
def regal(x):
    o=[B(x+s*.52,0,-1.55,.07,1.45,.4,MET,.02) for s in(1,-1)]
    for j,y in enumerate((.12,.55,.98)):
        o+=[B(x,y,-1.55,1.05,.05,.42,METD,.012)]
        for i in range(6):
            if (i*7+j*3+int(x>0))%5:o+=flasche(x-.4+i*.16,y+.05,-1.5,[GLAS,GLAS,'#24402c'][(i+j)%3],1.15)
    return o
OBJ['kuehl']=regal(-1.75)+regal(0)+regal(1.75)
OBJ['maschine']=[B(-1.7,0,-1.2,1.35,.3,1.0,STD),Z(-1.7,.3,-1.2,.42,.8,STH,.05),Z(-1.7,1.1,-1.2,.3,.16,MET,.03),Z(-1.7,.55,-1.2,.46,.08,ROT,.02),Z(-1.0,.35,-1.2,.09,1.2,METD,.02,(0,0,-math.pi/2)),B(1.29,0,-1.35,.84,1.0,.6,ST,.05),B(1.29,.55,-1.04,.72,.32,.04,SCHW,.015),B(2.1,0,-1.3,.7,1.3,.7,STD,.05)]+[Z(1.05+i*.16,.71,-1.03,.06,.04,[SCHAUM,BIER,SCHAUM,ROT][i],.01,(math.pi/2,0,0),n=16) for i in range(4)]+[Z(2.1+s*.18,1.3,-1.3,.07,.35,METD,.02) for s in(1,-1)]
OBJ['hebel']=[B(0,0,0,.42,.5,.34,STD,.04),B(0,.5,0,.3,.04,.24,MET,.015),Z(0,.5,0,.035,.55,MET,.01,(-.5,0,0),n=10),Z(0,.96,-.27,.09,.13,ROT,.04,(-.5,0,0),n=14)]
OBJ['schleuse']=[Z(-.0,.72,-1.8,.82,.16,MET,.05,(math.pi/2,0,0)),Z(0,.72,-1.72,.64,.14,STH,.05,(math.pi/2,0,0)),Z(0,.72,-1.6,.13,.12,ROT,.03,(math.pi/2,0,0))]+[B(math.sin(a)*.3,.72+math.cos(a)*.3-.3,-1.56,.07,.6,.07,MET,.025,(0,0,-a)) for a in(0,math.pi/3,-math.pi/3)]+[B(1.9,0,-1.45,.8,.9,.5,ST,.05),B(1.9,.62,-1.18,.55,.2,.04,BIER,.01)]+[B(-1.95,0,-1.4,.6,1.35,.55,STD,.05),B(-1.95,.2,-1.11,.42,1.0,.03,STH,.015)]
OBJ['gang']=[Z(x,y,-1.72,r,1.7,c,.02,(0,0,-math.pi/2)) for x in(-2.6,.9) for y,r,c in((1.05,.09,METD),(.8,.06,BIER))]+[B(-1.6,0,-1.5,.9,.4,.45,STH,.05),B(1.8,0,-1.5,.6,.85,.4,ROT,.05),B(1.8,.45,-1.28,.34,.24,.03,SCHAUM,.01)]
OBJ['bar']=[B(.6,0,-.95,2.6,.82,.5,HOLZ,.04),B(.6,.82,-.95,2.8,.1,.66,'#6e6250',.04),B(.6,.14,-.68,2.5,.05,.05,MET,.02),B(.6,0,-1.7,2.6,.5,.3,STD,.03),B(.6,.95,-1.72,2.6,.06,.28,MET,.015),Z(.2,.92,-1.0,.05,.42,MET,.015),Z(.2,1.3,-1.0,.045,.34,MET,.01,(math.pi/2,0,0)),Z(.55,.92,-1.0,.05,.42,MET,.015),Z(.55,1.3,-1.0,.045,.34,MET,.01,(math.pi/2,0,0)),Z(-1.75,0,-1.15,.42,1.0,HOLZ,.1),Z(-1.75,.2,-1.15,.44,.07,MET,.015),Z(-1.75,.75,-1.15,.44,.07,MET,.015)]+sum([flasche(-.45+i*.23,1.01,-1.7,[GLAS,'#24402c',GLAS,SCHAUM][i%4],1.2) for i in range(9)],[])+sum([[Z(x,0,-.2,.05,.5,MET,.01,n=10),Z(x,0,-.2,.2,.04,METD,.015,n=16),Z(x,.5,-.2,.2,.1,ROT,.04,n=18)] for x in(-.2,.6,1.4)],[])+[Z(1.35,.92,-.9,.08,.22,BIER,.01,n=14),Z(1.35,1.13,-.9,.085,.05,SCHAUM,.02,n=14)]
OBJ['aufzug']=[Z(0,0,0,1.75,.05,STD,.02,n=40),Z(0,.04,0,1.6,.03,STH,.01,n=40)]+[B(x,.07,z,.12,.02,.55,SCHAUM,.005,(0,w,0)) for z in(-.75,.1) for x,w in((-.2,-.785),(.2,.785))]+[B(s*2.2,0,-1.6,.35,1.6,.35,MET,.05) for s in(1,-1)]+[B(0,1.45,-1.6,4.4,.25,.35,MET,.05),B(0,1.5,-1.41,1.0,.14,.03,BIER,.01)]
OBJ['kranken']=bett(-1.95,-1.0,'#6f7a72')+bett(1.95,-1.0,'#6f7a72')+[B(1.17,0,-1.6,.62,.85,.4,SCHAUM,.04),B(1.17,.35,-1.38,.34,.1,.03,ROT,.01),B(1.17,.23,-1.38,.1,.34,.03,ROT,.01),Z(-1.2,0,-1.5,.03,1.4,MET,.01,n=10),Z(-1.2,1.1,-1.42,.09,.24,BIER,.03,n=14),Z(-1.2,0,-1.5,.18,.04,METD,.01,n=16)]
OBJ['quartier']=bett(-2.05,-1.0,ROT)+bett(-1.22,-1.0,STH)+bett(1.22,-1.0,STH)+bett(2.05,-1.0,ROT)
# Das Bergungsschiff (public/basis.js): Mannschaftsraum mit Missionstisch und Spinden, Waffenkammer, Funkraum
OBJ['messe']=[B(0,0,-.78,.9,.56,.34,STD,.03),B(0,.56,-.78,1.7,.07,.66,METD,.02),B(0,.63,-.78,1.5,.012,.5,SCHW,0)]+[B(s*.86,.6,-.78,.05,.09,.7,WARN,.01) for s in(1,-1)]+flasche(-.6,.64,-.62)+[Z(.62,.64,-.6,.035,.075,SCHAUM,.006,n=12)]
OBJ['messe']+=[t for x,c in((-2.22,'#2f7fb8'),(-1.84,'#c05a22'),(-1.46,'#c9c4b2'),(1.4,'#7a5cb0'),(1.78,'#2a9c80')) for t in(B(x,0,-1.62,.35,1.32,.42,ST,.02),B(x,.06,-1.4,.3,1.2,.02,STH,.012),B(x,1.02,-1.385,.3,.12,.012,c,.004),B(x+.1,.62,-1.38,.03,.12,.03,MET,.006),B(x,.86,-1.385,.2,.012,.012,SCHW,0),B(x,.81,-1.385,.2,.012,.012,SCHW,0))]
OBJ['messe']+=[B(2.24,0,-1.55,.42,.62,.5,STD,.02),B(2.24,.62,-1.6,.3,.42,.3,METD,.03),Z(2.24,.64,-1.42,.05,.1,GLAS,.01,n=12),B(-2.2,0,1.35,.5,.3,.42,HOLZ,.02,(0,.2,0)),B(-1.62,0,1.5,.34,.22,.3,ST,.02,(0,-.3,0))]
OBJ['waffen']=[B(0,0,-1.45,4.3,.56,.5,ST,.03),B(0,.56,-1.43,4.4,.05,.58,METD,.012),B(0,.7,-1.8,4.3,.98,.05,'#8b8674',.01)]+[B(x,.1,-1.19,.94,.38,.03,STH,.02) for x in(-1.6,-.53,.53,1.6)]+[B(x,.3,-1.165,.2,.03,.03,MET,.006) for x in(-1.6,-.53,.53,1.6)]+[B(0,y,-1.76,4.2,.03,.04,METD,.004) for y in(.86,1.12,1.38)]+[B(x,.7,-1.76,.05,.95,.07,MET,.01) for x in(-2.1,-.7,.7,2.1)]
OBJ['waffen']+=[B(-2.25,0,1.4,.42,.4,.5,ST,.03),B(-2.25,.4,1.4,.44,.03,.52,WARN,.006),B(2.2,0,1.35,.5,.34,.44,'#4a5236',.02,(0,.3,0))]
OBJ['funk']=[B(0,0,-1.45,3.3,.52,.5,STD,.03),B(0,.52,-1.4,3.4,.05,.62,METD,.015),B(0,.56,-1.62,3.2,.62,.16,ST,.03)]+[B(x,.6,-1.525,.56,.44,.03,SCHW,.02) for x in(-1.2,-.6,.6,1.2)]+[Z(0,.84,-1.53,.28,.05,METD,.02,(math.pi/2,0,0),n=30)]+[B(x+i*.09,.575,-1.22,.05,.03,.05,[SCHAUM,ROT,MET,WARN][(i+int(x*2))%4],.008) for x in(-1.4,-.5,.4,1.1) for i in range(4)]
OBJ['funk']+=[t for x in(-2.15,2.15) for t in([B(x,0,-1.5,.6,1.5,.5,ST,.03)]+[B(x,.1+j*.27,-1.24,.52,.22,.02,[STD,SCHW][j%2],.01) for j in range(5)]+[Z(x+k*.13,1.0,-1.2,.1,.04,MET,.01,(math.pi/2,0,0),n=20) for k in(1,-1)])]+[Z(-.1,0,-.62,.2,.05,STD,.02,n=16),Z(-.1,.05,-.62,.04,.3,MET,.01,n=10),B(-.1,.34,-.62,.42,.08,.4,'#3a2a22',.04),B(-.1,.44,-.42,.4,.4,.07,'#3a2a22',.04,(.12,0,0))]
OBJ['werkstatt']=[B(-.9,0,-1.42,2.6,.52,.56,ST,.03),B(-.9,.52,-1.42,2.7,.06,.64,'#6b5a42',.012),B(-.9,.68,-1.8,2.5,.8,.05,'#7d7868',.01),B(-1.75,.58,-1.3,.26,.2,.22,METD,.03),B(-1.75,.7,-1.12,.2,.08,.1,MET,.01),Z(-.45,.58,-1.4,.12,.05,STD,.01,n=16),Z(-.45,.63,-1.4,.03,.34,MET,.01,n=10),B(-.38,.94,-1.36,.26,.1,.12,WARN,.02)]
OBJ['werkstatt']+=[t for i in range(7) for t in(Z(-1.95+i*.33,.86+(i%3)*.1,-1.74,.014,.3-(i%2)*.08,[MET,METD,SCHW][i%3],.003,n=8),B(-1.95+i*.33,.84+(i%3)*.1,-1.74,.06,.08,.04,[ROT,WARN,'#2f5f86'][i%3],.01))]
OBJ['werkstatt']+=[B(1.55,0,-1.2,1.1,.08,.9,SCHW,.01),B(1.55,.08,-1.2,.8,.42,.6,STH,.04),Z(1.35,.5,-1.2,.17,.3,METD,.03,n=22),Z(1.72,.5,-1.2,.1,.42,MET,.02,n=18),Z(1.35,.8,-1.2,.05,.5,'#3a3d40',.01,(0,0,-1.1),n=10),B(2.3,0,-1.62,.3,1.5,.3,WARN,.02),B(1.65,1.42,-1.62,1.5,.12,.14,WARN,.015),Z(1.55,1.0,-1.62,.012,.44,SCHW,0,n=6),B(1.55,.93,-1.62,.1,.1,.06,MET,.02),B(-2.2,0,1.4,.5,.36,.4,ROT,.02,(0,.2,0)),Z(2.2,0,1.35,.18,.5,'#2f5f86',.03,n=18)]
OBJ['training']=[B(-1.75,0,-1.45,.9,.05,.5,SCHW,.01),B(-1.75,.05,-1.5,.5,.3,.3,METD,.02),B(-1.75,.4,-1.4,.36,.08,1.0,'#5a2a20',.04),B(-2.1,.05,-1.72,.07,1.05,.07,MET,.01),B(-1.4,.05,-1.72,.07,1.05,.07,MET,.01),Z(-2.3,.95,-1.68,.022,1.1,MET,.004,(0,0,-math.pi/2),n=10)]+[Z(x,.95,-1.68,.17,.07,SCHW,.015,(0,0,-math.pi/2),n=22) for x in(-2.28,-2.2,-1.36,-1.28)]
OBJ['training']+=[t for x,h in((.35,1.3),(1.25,1.3),(2.1,1.3)) for t in(B(x,0,-1.72,.62,.04,.2,STD,.01),B(x,.04,-1.76,.05,.5,.05,MET,.005),B(x,.5,-1.74,.4,.52,.03,'#c9c0a4',.01),Z(x,1.0,-1.74,.13,.2,'#c9c0a4',.05,n=18),Z(x,.76,-1.715,.13,.012,ROT,.002,LAUF_,n=24),Z(x,.76,-1.7,.055,.012,'#c9c0a4',.002,LAUF_,n=18))]
OBJ['training']+=[Z(-.45,.35,-1.3,.15,.75,'#4a3022',.05,n=20),Z(-.45,1.1,-1.3,.014,.6,MET,0,n=6),B(-.45,1.7,-1.55,.08,.06,.6,MET,.01),B(1.2,0,-1.0,2.2,.3,.1,HOLZ,.015),B(1.2,.3,-1.0,2.25,.03,.16,METD,.006),B(-2.2,0,1.35,.42,.1,.3,'#5a2a20',.03),Z(-1.75,.0,1.4,.09,.12,SCHW,.02,n=14)]
OBJ['reaktor']=[Z(0,0,0,.95,.2,STD,.04,n=36),Z(0,.2,0,.72,.16,MET,.04,n=36),Z(0,1.62,0,.5,.18,MET,.04,n=36)]+[B(math.sin(a)*.62,.3,math.cos(a)*.62,.13,1.4,.13,STH,.04,(0,a,0)) for a in(math.pi*.25,math.pi*.75,-math.pi*.25,-math.pi*.75)]
OBJ['kernkammer']=[B(-2.1,0,-1.4,.8,1.3,.6,ST,.05),B(-2.1,.7,-1.08,.6,.35,.03,BIER,.01),B(2.1,0,-1.4,.8,1.3,.6,ST,.05),B(2.1,.7,-1.08,.6,.35,.03,BIER,.01)]
OBJ['energiekern']=[Z(0,0,0,.17,.1,MET,.03),Z(0,.1,0,.12,.3,SCHAUM,.05),Z(0,.4,0,.17,.1,MET,.03),Z(0,.19,0,.135,.12,ROT,.02)]
OBJ['riss']=[S([(K([-.5,.75,0],[-.12,1.0,0],.02,.07),.02,SCHW),(K([-.12,1.0,0],[.1,.72,0],.07,.08),.02,SCHW),(K([.1,.72,0],[.5,1.12,0],.08,.015),.02,SCHW),(K([.0,.86,0],[.12,1.3,0],.06,.012),.02,SCHW)],h=.02,ziel=500)]
OBJ['rohr']=[Z(-.6,.9,0,.1,.5,METD,.02,(0,0,-math.pi/2)),Z(.14,.9,0,.1,.5,METD,.02,(0,0,-math.pi/2)),Z(-.12,.9,0,.14,.07,ROT,.02,(0,0,-math.pi/2)),Z(.07,.9,0,.14,.07,ROT,.02,(0,0,-math.pi/2))]
OBJ['sicherung']=[B(0,.45,0,.6,.8,.16,STD,.03),B(0,.5,.09,.5,.7,.02,SCHW,.01),B(.42,.45,.1,.6,.8,.05,STH,.02,(0,-1.0,0))]+[B(-.14+i*.14,.6,.12,.06,.2,.05,[ROT,BIER,ROT][i],.01) for i in range(3)]
# Brutkammer: glasige Eier in einem Nest aus Schleim
EI='#5f5a40';SCHL='#15150f'
nest=[(E([x,.0,z],[r*1.5,.12,r*1.5]),.25,SCHL) for x,z,r in((-1.9,-1.1,.5),(-1.1,-1.45,.35),(1.8,-1.2,.55),(2.2,.6,.4),(-2.2,.7,.35),(1.0,-1.6,.25))]
eier=[(E([x,y,z],[r*.72,r,r*.72],[w,0,w]),.09,EI) for x,y,z,r,w in((-1.9,.5,-1.1,.52,.1),(-1.3,.34,-1.4,.36,-.2),(-2.25,.3,-.55,.32,.2),(1.8,.55,-1.2,.58,-.1),(2.25,.35,-.6,.38,.2),(1.15,.27,-1.5,.3,.1),(2.2,.3,.65,.34,0),(-2.2,.27,.75,.3,0),(-.95,.25,-1.65,.26,0))]
OBJ['brut']=[S(nest+eier+[(K([-1.9,.1,-1.1],[-2.5,1.4,-1.75],.09,.04),.2,SCHL),(K([1.8,.1,-1.2],[2.5,1.5,-1.75],.1,.04),.2,SCHL),(K([1.15,.1,-1.6],[1.0,1.2,-1.85],.06,.03),.2,SCHL)],h=.045,ziel=5000)]

MATS=[]
def neu(name,me,c):
    a=me.color_attributes.new('Farbe','FLOAT_COLOR','CORNER') if 'Farbe' not in me.color_attributes else me.color_attributes['Farbe']
    if c is not None:v=np.tile(np.append(hx(c),1).astype(np.float32),len(me.loops));a.data.foreach_set('color',v)
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return o
def form(t):
    mat=t[6] if t[0]=='box' else 0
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
        _,p,(b,h,d),c,r,w,_=t;bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(b,h,d),verts=bm.verts);mitte=(p[0],p[1]+h/2,p[2])
        if r:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(r,min(b,h,d)*.45),segments=2,profile=.6,affect='EDGES')
    else:
        _,p,(ra,h,r2),c,r,w,n=t;bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=ra,radius2=r2 or ra,depth=h);bmesh.ops.rotate(bm,matrix=Euler((-math.pi/2,0,0)).to_matrix(),verts=bm.verts);mitte=p
        if r:bmesh.ops.bevel(bm,geom=[e for e in bm.edges if len(e.link_faces)==2 and any(len(f.verts)>4 for f in e.link_faces)],offset=min(r,h*.45,ra*.45),segments=2,profile=.6,affect='EDGES')
        bmesh.ops.translate(bm,vec=(0,h/2,0),verts=bm.verts)   # dreht um den Fußpunkt
    dreh=Euler(w).to_matrix() if w[0]!='q' else Vector((0,1,0)).rotation_difference(Vector((w[1],0,w[2]))).to_matrix();bmesh.ops.rotate(bm,matrix=dreh,verts=bm.verts);bmesh.ops.translate(bm,vec=mitte,verts=bm.verts);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new('t');bm.to_mesh(me);bm.free();[(setattr(q,'use_smooth',True),setattr(q,'material_index',mat)) for q in me.polygons];return neu('t',me,c)
