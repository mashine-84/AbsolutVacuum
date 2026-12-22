# Baut die Figuren in Blender: Grundform aus weich verschmolzenen Körpern -> feines Netz -> Spielmodell mit Textur, Relief und Skelett-Gewichten
# Aus mashine-84/Party (werkstatt/figuren/bau.py) übernommen. Die Marines stehen in marines.py.
import bpy, numpy as np, sys, json, struct, io, math, time, os
from skimage.measure import marching_cubes
from PIL import Image
AUS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','modelle','')
os.makedirs(AUS,exist_ok=True)
hx=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],np.float32)
def rot(w):
    a,b,c=w;X=np.array([[1,0,0],[0,math.cos(a),-math.sin(a)],[0,math.sin(a),math.cos(a)]]);Y=np.array([[math.cos(b),0,math.sin(b)],[0,1,0],[-math.sin(b),0,math.cos(b)]]);Z=np.array([[math.cos(c),-math.sin(c),0],[math.sin(c),math.cos(c),0],[0,0,1]]);return X@Y@Z
class E:   # Ellipsoid
    def __init__(s,p,r,w=None):s.p=np.array(p,np.float32);s.r=np.array(r,np.float32);s.m=rot(w).T.astype(np.float32) if w else None
    def __call__(s,q):
        v=q-s.p
        if s.m is not None:v=v@s.m.T
        k0=np.linalg.norm(v/s.r,axis=-1);k1=np.linalg.norm(v/(s.r*s.r),axis=-1);return k0*(k0-1)/np.maximum(k1,1e-6)
    def sp(s):e=E(s.p*[-1,1,1],s.r);e.m=None if s.m is None else s.m*np.array([[1,-1,-1],[-1,1,1],[-1,1,1]],np.float32);return e
class K:   # verjüngter Stab
    def __init__(s,a,b,r1,r2,rip=0,n=0):s.a=np.array(a,np.float32);s.b=np.array(b,np.float32);s.r1=r1;s.r2=r2;s.rip=rip;s.n=n
    def __call__(s,q):
        ba=s.b-s.a;pa=q-s.a;h=np.clip((pa@ba)/(ba@ba),0,1);r=s.r1+(s.r2-s.r1)*h
        if s.rip:r=r+s.rip*np.cos(h*s.n*2*np.pi)
        return np.linalg.norm(pa-h[...,None]*ba,axis=-1)-r
    def sp(s):return K(s.a*[-1,1,1],s.b*[-1,1,1],s.r1,s.r2,s.rip,s.n)
class Q:   # abgerundeter Quader
    def __init__(s,p,r,e,w=None):s.p=np.array(p,np.float32);s.r=np.array(r,np.float32);s.e=e;s.m=rot(w).T.astype(np.float32) if w else None
    def __call__(s,q):
        v=q-s.p
        if s.m is not None:v=v@s.m.T
        d=np.abs(v)-(s.r-s.e);return np.linalg.norm(np.maximum(d,0),axis=-1)+np.minimum(d.max(-1),0)-s.e
    def sp(s):e=Q(s.p*[-1,1,1],s.r,s.e);e.m=None if s.m is None else s.m*np.array([[1,-1,-1],[-1,1,1],[-1,1,1]],np.float32);return e
class Dreh: # Drehkörper aus Profil [(y,r)...], weich interpoliert
    def __init__(s,prof):
        from scipy.interpolate import PchipInterpolator as P
        a=np.array(prof,np.float32);s.y0,s.y1=a[0,0],a[-1,0];s.f=P(a[:,0],a[:,1]);s.y=np.linspace(s.y0,s.y1,240).astype(np.float32);s.r=s.f(s.y).astype(np.float32);s.g=np.gradient(s.r,s.y)
    def __call__(s,q):
        y=np.clip(q[...,1],s.y0,s.y1);r=np.interp(y,s.y,s.r);g=np.interp(y,s.y,s.g);rad=np.hypot(q[...,0],q[...,2]);d=(rad-r)/np.sqrt(1+np.minimum(g*g,9));o=np.abs(q[...,1]-y);return np.where(o>0,np.hypot(np.maximum(rad-r,0),o),d).astype(np.float32)
    def sp(s):return s
class Ring:
    def __init__(s,p,R,r,w=None):s.p=np.array(p,np.float32);s.R=R;s.rr=r;s.m=rot(w).T.astype(np.float32) if w else None
    def __call__(s,q):
        v=q-s.p
        if s.m is not None:v=v@s.m.T
        return np.hypot(np.hypot(v[...,0],v[...,1])-s.R,v[...,2])-s.rr
    def sp(s):return s
def smin(a,b,k):h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k):return -smin(-a,-b,k)
# Rauschen für Fell-Zacken und feine Strähnen
rng=np.random.RandomState(4)
def welle(q,f,seed=0):
    r=np.random.RandomState(seed);o=0
    for _ in range(5):
        d=r.randn(3);d/=np.linalg.norm(d);o=o+np.sin(q@(d*f*(.7+r.rand()*.7)).astype(np.float32)+r.rand()*6.3)
    return o/5
def zacken(q,n=9,h=.03):  # Fransen am Musterrand
    a=np.arctan2(q[...,0],q[...,2]+.6*q[...,1])*n+q[...,1]*14;return h*(2*np.abs(a/np.pi%1-.5)*2-1)*(.6+.4*welle(q,9,3))
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mal=lambda col,maske,c:col+(hx(c)-col)*maske[...,None]
k_=lambda d,w=.004:np.clip(.5-d/(2*w),0,1)

class Figur:pass
def hand(a,c,farbe,dick=1,daumen=1):
    # Pfote oder Handschuh: Handfläche, drei leicht gekrümmte Finger, Daumen nach vorn
    c=np.array(c,np.float32);d=np.array([.62,-.77,.12],np.float32);d/=np.linalg.norm(d);z=np.array([0,0,1],np.float32);q=np.array([.77,.62,0],np.float32)
    a('handL',E(c,[.09*dick,.085*dick,.098*dick]),.03,farbe,1)
    for i in(-1,0,1):
        b=c+d*.045*dick+z*i*.062*dick;m=b+d*(.075 if i==0 else .062)*dick;a('handL',K(b,m,.044*dick,.043*dick),.022,farbe,1);a('handL',K(m,m+d*.03*dick-q*.05*dick,.043*dick,.036*dick),.018,farbe,1)
    b=c-q*.035*dick+z*.07*dick;a('handL',K(b,b+d*.05*dick+z*.055*dick-q*.03*dick,.042*dick,.035*dick),.025,farbe,1)
def feld(f,q,fein=True):
    d=None
    for _,p,k,_ in f.teile:e=p(q);d=e if d is None else smin(d,e,k)
    for p,k in f.ab:d=smax(d,-p(q),k)
    if fein:
        for p in f.rillen:d=smax(d,-p(q),.012)
        for y,t in getattr(f,'ringe',[]):
            m=(np.hypot(q[...,0],q[...,2])<.47)&(np.abs(q[...,1]-y)<.05);d=np.where(m,d+t*np.exp(-((q[...,1]-y)/.0065)**2),d)
        for p in getattr(f,'nieten',[]):d=smin(d,p(q),.004)
    return d
GR=['becken','brust','kopf','armL','armR','uarmL','uarmR','handL','handR','beinL','beinR','fussL','fussR','schwanz1','schwanz2']
def gewichte(f,v):
    g={}
    for n,p,_,_ in f.teile:e=p(v);g[n]=np.minimum(g[n],e) if n in g else e
    n=list(g);D=np.stack([g[k] for k in n],1);W=np.exp(-(D-D.min(1,keepdims=True))*(26 if not f.meta['ding'] else 220));W/=W.sum(1,keepdims=True);o=np.zeros((len(v),len(GR)),np.float32)
    t=np.clip((v[:,1]-.66)/.84,0,1);b=np.stack([np.clip(1-2*t,0,1),1-np.abs(2*t-1),np.clip(2*t-1,0,1)],1)
    for i,k in enumerate(n):
        if k=='rumpf':o[:,:3]+=W[:,i:i+1]*(b if f.meta['ding'] else np.stack([b[:,0],b[:,1]+b[:,2]*.8,b[:,2]*.2],1))
        else:o[:,GR.index(k)]+=W[:,i]
    idx=np.argsort(-o,1)[:,:4];w=np.take_along_axis(o,idx,1);return idx.astype(np.uint8),(w/w.sum(1,keepdims=True)).astype(np.float32)
def netz(name,v,t):
    m=bpy.data.meshes.new(name);m.from_pydata(v.tolist(),[],t.tolist());m.update();o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);m.shade_smooth();return o
def baue(f,N=1024,dreiecke=9000):
    t0=time.time();bpy.ops.wm.read_factory_settings(use_empty=True)
    lo=np.array([-1.2,-.03,-.6],np.float32);hi=np.array([1.2,2.5,1.0],np.float32);h=.0105;ax=[np.arange(lo[i],hi[i],h,dtype=np.float32) for i in range(3)];F=np.empty([len(a) for a in ax],np.float32)
    for i in range(0,len(ax[0]),16):F[i:i+16]=feld(f,np.stack(np.meshgrid(ax[0][i:i+16],ax[1],ax[2],indexing='ij'),-1))
    v,t,_,_=marching_cubes(F,0,spacing=(h,h,h));v=v+lo
    # Punkte genau auf die Fläche ziehen
    v=v.astype(np.float32)
    def grad(q,e=.004):return np.stack([feld(f,q+np.eye(3,dtype=np.float32)[i]*e)-feld(f,q-np.eye(3,dtype=np.float32)[i]*e) for i in range(3)],-1)/(2*e)
    for _ in range(2):g=grad(v);v=v-(feld(f,v)[:,None]*g/np.maximum((g*g).sum(1,keepdims=True),.2)).astype(np.float32)
    g=grad(v[t[:,0]]);n=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    if (n*g).sum()<0:t=t[:,::-1]
    print(f.name,'fein',len(v),round(time.time()-t0,1),'s');hoch=netz('hoch',v,t)
    tief=netz('tief',v,t);bpy.context.view_layer.objects.active=tief;tief.select_set(True)
    m=tief.modifiers.new('d','DECIMATE');m.ratio=dreiecke/len(t);bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(70),island_margin=.006,area_weight=.2);bpy.ops.object.mode_set(mode='OBJECT')
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.render.bake.use_selected_to_active=True;sc.render.bake.cage_extrusion=.03;sc.render.bake.max_ray_distance=.08;sc.render.bake.margin=10
    mat=bpy.data.materials.new('m');mat.use_nodes=True;kn=mat.node_tree.nodes.new('ShaderNodeTexImage');tief.data.materials.clear();tief.data.materials.append(mat);mat.node_tree.nodes.active=kn;hoch.select_set(True);bpy.context.view_layer.objects.active=tief
    w=bpy.data.worlds.new('w');sc.world=w;w.light_settings.distance=.35
    def backe(art,s):
        im=bpy.data.images.new(art,N,N,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color';kn.image=im;sc.cycles.samples=s;bpy.ops.object.bake(type=art);a=np.empty(N*N*4,np.float32);im.pixels.foreach_get(a);return a.reshape(N,N,4)[...,:3]
    pos=backe('POSITION',1);nor=backe('NORMAL',1);ao=backe('AO',24)[...,0];print('gebacken',round(time.time()-t0,1),'s')
    col=np.empty((N,N,3),np.float32);rau=np.empty((N,N),np.float32)
    for i in range(0,N,64):col[i:i+64],rau[i:i+64]=f.farbe(pos[i:i+64])
    from scipy.ndimage import gaussian_filter
    ao=gaussian_filter(ao,1.2);tint=(1-(1-ao)*.75);col=col*np.stack([tint**.85,tint,tint**1.02],-1)
    me=tief.data;me.calc_loop_triangles();lp=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',lp);uv=np.empty(len(me.loops)*2,np.float32);me.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2);tr=np.empty(len(me.loop_triangles)*3,np.int32);me.loop_triangles.foreach_get('loops',tr)
    vk=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',vk);vk=vk.reshape(-1,3);nn=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('normal',nn);nn=nn.reshape(-1,3)
    s=np.concatenate([lp[:,None].astype(np.float64),np.round(uv,5)],1);_,erst,inv=np.unique(s,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);P=vk[lp[erst]];NO=nn[lp[erst]];UV=uv[erst];IX=inv[tr].astype(np.uint32);J,WG=gewichte(f,P)
    def bild(a,q):b=io.BytesIO();Image.fromarray((np.clip(a[::-1],0,1)*255+.5).astype(np.uint8)).save(b,'WEBP',quality=q,method=6);return b.getvalue()
    orm=np.stack([ao,rau,np.zeros_like(rau)],-1);bilder=[bild(col,90),bild(nor,92),bild(orm,82)]
    # Mundfläche: Gitter auf die Schnauze gelegt
    c=f.meta['mund'];n=14;gx,gy=np.meshgrid(np.linspace(-.5,.5,n),np.linspace(-.5,.5,n));q=np.stack([c['c'][0]+gx*c['w'],c['c'][1]+gy*c['h'],np.full_like(gx,.95)],-1).reshape(-1,3).astype(np.float32)
    for _ in range(90):q[:,2]-=np.clip(feld(f,q,False),-.05,.05)*.7
    q[:,2]+=.006;f.meta['mund']['gitter']=[round(float(a),4) for a in q.reshape(-1)];f.meta['mund']['n']=n
    kopf=dict(f.meta,name=f.name,knochen=GR,ecken=len(P),index=len(IX),bilder=[len(b) for b in bilder]);roh=b''.join([P.astype('<f4').tobytes(),NO.astype('<f4').tobytes(),UV.astype('<f4').tobytes(),(WG*65535+.5).astype('<u2').tobytes(),J.tobytes(),IX.astype('<u4').tobytes()]+bilder);js=json.dumps(kopf).encode();js+=b' '*(-len(js)%4)
    open(AUS+f.name+'.fig','wb').write(struct.pack('<I',len(js))+js+roh)
    print(f.name,'fertig',len(P),'Ecken',len(IX)//3,'Dreiecke',(len(js)+len(roh))//1024,'KB',round(time.time()-t0,1),'s')
