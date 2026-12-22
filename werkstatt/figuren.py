# Marines, Überlebender (crew) und Alien. Aufruf: python3 werkstatt/figuren.py [captain techniker schuetze sanitaeter panzer crew alien]
# (braucht: pip install bpy scikit-image scipy pillow). Maße in Metern, y oben, z nach vorn. Seite R entsteht durch Spiegeln.
import sys, math
from figurenbau import *
def kurve(pts,r1,r2=None):   # Schlauch durch mehrere Punkte
    r2=r2 or r1;n=len(pts)-1;return[K(pts[i],pts[i+1],r1+(r2-r1)*i/n,r1+(r2-r1)*(i+1)/n) for i in range(n)]
rausch=lambda q,f,s:welle(q,f,s)
def fbm(q,f,s,n=4):o=0;[o:=o+welle(q,f*2.1**i,s+i)*.55**i for i in range(n)];return o

STOFF='#34372f';PLATTE='#4d5147';LEDER='#2a221b';GUMMI='#121413';STAHL='#6a6d69';VISIER='#0b0a08'
ROLLEN=dict(techniker='#2c7fb8',schuetze='#cc5214',sanitaeter='#d8d3c2',panzer='#7b5cb8',captain='#2a9c80',crew='#b8892a')
def marine(name):
    C=ROLLEN[name];f=Figur();f.name=name;T=[];dick=1.13 if name=='panzer' else 1
    def a(g,p,k,c,s=0):
        for x in p if isinstance(p,list) else [p]:
            T.append((g,x,k,c))
            if s:T.append((g.replace('L','R'),x.sp(),k,c))
    # Rumpf: dicker Drillich, Weste in Segmenten, Koppel mit Taschen
    a('rumpf',E([0,1.0,0],[.178,.135,.138]),.05,STOFF);a('rumpf',Q([0,1.31,-.005],[.195,.21,.13],.1),.06,STOFF)
    a('rumpf',Q([0,1.39,.055],[.188*dick,.125,.105*dick],.045),.008,PLATTE);a('rumpf',Q([0,1.39,-.06],[.185*dick,.14,.09],.045),.008,PLATTE)
    a('rumpf',Q([.0,1.415,.158*dick],[.115,.062,.016],.012),.004,PLATTE);a('rumpf',Q([.0,1.325,.152*dick],[.135,.018,.018],.008),.004,STAHL)
    for i in range(3):a('rumpf',Q([0,1.235-i*.055,.03],[.172-i*.004,.024,.122],.02),.005,PLATTE)
    a('rumpf',Q([0,1.045,0],[.182,.026,.146],.02),.006,LEDER);a('rumpf',Q([0,1.045,.146],[.035,.026,.012],.006),.003,STAHL)
    for x,z,b in((.12,.135,.04),(-.115,.137,.045),(.185,.03,.03),(-.188,.02,.03),(.1,-.14,.05),(-.1,-.14,.05)):a('rumpf',Q([x,1.0,z],[b,.052,.034],.012),.005,LEDER);a('rumpf',Q([x,1.036,z+(.004 if z>0 else -.004)],[b*1.06,.016,.037],.008),.003,LEDER)
    for x in(.1,.06,-.06,-.1):a('rumpf',K([x,1.2,.155],[x,1.265,.158],.0125,.0125),.004,STAHL)       # Patronen auf der Weste
    # Tornister: Gestell, in das das Spiel den Glastank setzt, Flaschen, Schläuche zum Helm
    a('rumpf',Q([0,1.36,-.185],[.165,.19,.04],.02),.006,STAHL);a('rumpf',Q([0,1.53,-.215],[.115,.024,.07],.012),.005,PLATTE);a('rumpf',Q([0,1.185,-.215],[.115,.024,.07],.012),.005,PLATTE)
    a('rumpf',K([.145,1.24,-.225],[.145,1.47,-.225],.036,.036),.004,PLATTE,1);a('rumpf',K([.145,1.47,-.225],[.145,1.51,-.225],.02,.014),.004,STAHL,1)
    a('rumpf',kurve([[.13,1.5,-.2],[.2,1.56,-.1],[.17,1.6,.02],[.1,1.62,.1]],.0145),.004,GUMMI,1);a('rumpf',Ring([0,1.565,-.005],.098,.026,[math.pi/2,0,0]),.008,STAHL)
    # Kopf: geschlossener Helm mit dunklem Visier, Kinnfilter, Lampe, Kamera
    a('kopf',E([0,1.735,-.012],[.132,.142,.158]),.01,PLATTE);a('kopf',Q([0,1.655,.04],[.098,.05,.1],.035),.012,PLATTE)
    a('kopf',Q([0,1.728,.062],[.112,.052,.092],.042),.004,VISIER);a('kopf',Q([0,1.79,.085],[.12,.016,.082],.012,[.18,0,0]),.004,PLATTE);a('kopf',Q([0,1.873,-.02],[.034,.013,.12],.01),.006,C)
    a('kopf',K([.062,1.635,.12],[.075,1.622,.158],.027,.031),.004,GUMMI,1);a('kopf',Q([0,1.638,.135],[.022,.026,.02],.008),.004,STAHL)
    a('kopf',K([.128,1.72,-.01],[.15,1.72,-.01],.042,.034),.004,STAHL,1);a('kopf',Q([-.142,1.79,.03],[.02,.022,.055],.008),.004,GUMMI);a('kopf',K([.146,1.79,.0],[.146,1.79,.075],.021,.025),.004,STAHL);a('kopf',K([-.14,1.74,-.06],[-.155,1.96,-.1],.006,.003),.004,GUMMI)
    # Arme
    g=1.18*dick
    a('armL',K([.205,1.455,-.005],[.345,1.2,-.03],.07,.056),.035,STOFF,1);a('armL',E([.24,1.475,-.004],[.088*g,.075*g,.1*g]),.006,PLATTE,1);a('armL',Q([.29*dick,1.425,-.008],[.034,.088,.09*dick],.02,[0,0,.42]),.005,C,1)
    a('uarmL',K([.345,1.2,-.03],[.455,.985,.055],.055,.041),.02,STOFF,1);a('uarmL',E([.352,1.195,-.055],[.05,.058,.034]),.006,PLATTE,1);a('uarmL',K([.385,1.125,.0],[.445,1.005,.048],.058,.05),.005,PLATTE,1);a('uarmL',Q([.44,1.075,.055],[.03,.05,.02],.008,[-.35,0,.48]),.004,GUMMI)
    hand(a,[.485,.93,.078],GUMMI,.56)
    # Beine
    a('beinL',K([.1,.97,0],[.118,.53,.02],.098,.066),.04,STOFF,1);a('beinL',Q([.142,.78,.035],[.045,.115,.062],.03,[.04,0,.05]),.006,PLATTE,1);a('beinL',Q([.19,.82,-.01],[.022,.075,.055],.014),.005,LEDER,1)
    a('schL',K([.118,.53,.02],[.122,.12,-.015],.066,.046),.03,STOFF,1);a('schL',E([.118,.53,.062],[.054,.066,.04]),.006,PLATTE,1);a('schL',Q([.121,.33,.045],[.046,.125,.03],.022,[-.05,0,0]),.006,PLATTE,1)
    a('schL',K([.122,.235,-.012],[.122,.135,-.012],.066,.062),.006,LEDER,1);a('fussL',E([.124,.075,.055],[.056,.062,.145]),.02,LEDER,1);a('fussL',K([.122,.14,-.015],[.122,.06,-.02],.06,.058),.02,LEDER,1);a('fussL',Q([.124,.018,.045],[.062,.02,.155],.014),.004,GUMMI,1);a('fussL',E([.124,.08,.15],[.05,.045,.055]),.005,STAHL,1)
    if name=='panzer':
        a('armL',Q([.265,1.55,-.005],[.08,.03,.1],.018,[0,0,-.35]),.005,PLATTE,1);a('rumpf',Q([0,1.58,.105],[.15,.035,.03],.015,[-.35,0,0]),.006,PLATTE);a('kopf',Q([0,1.72,.15],[.13,.012,.012],.006),.003,STAHL)
    if name=='techniker':a('rumpf',Q([.2,1.03,-.09],[.035,.1,.05],.015),.005,LEDER);a('rumpf',K([.2,1.05,-.09],[.2,1.2,-.09],.011,.011),.003,STAHL);a('kopf',Q([.0,1.845,.07],[.06,.022,.03],.01),.004,STAHL)
    if name=='sanitaeter':a('rumpf',Q([-.215,1.0,-.05],[.05,.1,.09],.02),.005,C)
    if name=='schuetze':a('rumpf',kurve([[.17,1.5,.1],[.09,1.4,.165],[-.03,1.28,.175],[-.14,1.17,.14]],.026),.004,LEDER)
    if name=='captain':a('rumpf',Q([-.2,1.09,-.03],[.03,.12,.06],.014),.005,LEDER);a('kopf',Q([0,1.835,.12],[.05,.022,.016],.006),.003,C);a('kopf',K([.13,1.76,-.07],[.15,2.0,-.12],.007,.003),.004,GUMMI)
    if name=='crew':T=[(g,p,k,{PLATTE:'#7d6322',STOFF:'#6e5a26',C:'#8c8677'}.get(c,c)) for g,p,k,c in T]   # Wartungsanzug statt Panzerung
    f.teile=T;f.ab=[];f.rillen=[K([0,1.3,.168],[0,1.47,.176],.0035,.0035)]+[K([s*.145,1.31,.16],[s*.13,1.48,.155],.003,.003) for s in(1,-1)];f.kasten=([-.68,-.012,-.36],[.68,2.0,.3]);f.fein=.0068;f.hart=90
    f.rumpf=lambda v:(lambda t:np.stack([1-t,t,0*t],1))(sm(v[:,1],1.04,1.2))
    far=np.stack([hx(t[3]) for t in T])
    def welche(q):return np.stack([p(q) for _,p,_,_ in T]).argmin(0)
    tuch='#6e5a26' if name=='crew' else STOFF
    def relief(q):   # Falten im Stoff, Dellen und Kratzer im Blech
        nah=np.min(np.stack([p(q) for (g,p,k,c) in T if c==tuch]),0);hart=np.min(np.stack([p(q) for (g,p,k,c) in T if c!=tuch]),0);s=np.clip((hart-nah)/.012,0,1)
        fa=np.abs(welle(q*np.array([.6,1.6,.6],np.float32),46,11))*.011+welle(q,95,5)*.0022;return (fa-.003)*s+welle(q,60,9)*.0009*(1-s)
    f.relief=relief
    def farbe(q,ao):
        x,y,z=q[...,0],q[...,1],q[...,2];nr=welche(q);c=far[nr].copy();ist=lambda h:np.abs(far[nr]-hx(h)).sum(-1)<.004;blech=ist(PLATTE)|ist(C);st=ist(STAHL);vi=ist(VISIER);stoff=ist(tuch)
        rau=np.where(vi,.06,np.where(st,.38,np.where(blech,.5,np.where(ist(GUMMI),.6,.86)))).astype(np.float32);met=np.where(st,.85,np.where(blech,.25,0)).astype(np.float32)
        # Rollenfarbe: Streifen auf Brust und Helm, abgewetzt
        n1=fbm(q,17,3);n2=fbm(q,70,20,3);ab=k_(-n1*.9-n2*.55+.42,.12)
        streif=((np.abs(x-.115)<.034)&(z>.1)&(y>1.27)&(y<1.52))|((np.abs(x)<.036)&(y>1.8));c=mal(c,(streif&blech)*(1-ab*.8),C)
        if name=='sanitaeter':
            kreuz=lambda u,w,s:np.minimum(np.maximum(np.abs(u)-s,np.abs(w)-s*.32),np.maximum(np.abs(u)-s*.32,np.abs(w)-s))
            for m,an in((kreuz(x+.06,y-1.415,.036),(z>.12)),(kreuz(z+.008,y-1.42,.04),(np.abs(x)>.24)&(y>1.3)),(kreuz(z+.05,y-1.0,.05),(x<-.24)&(y<1.15))):c=mal(c,k_(m,.002)*an*(1-ab*.6),'#8c1c14')
        if name=='schuetze':c=mal(c,((np.abs(((y*1.0+z*.8)*17)%1-.5)<.22)&ist(C))*.9,'#17140f')
        # Blanke Kanten und Kratzer, Schmutz in den Ecken, Staub und Schlamm unten
        kante=np.clip(n2*2.2-.75+np.clip(ao-.86,0,1)*3,0,1)*blech;kratz=np.clip(welle(q*np.array([1,3.4,1],np.float32),150,7)*3.2-1.7,0,1)*blech;k2=np.clip(kante*.65+kratz*.8,0,1)
        c=c+(hx('#8d8f8a')-c)*k2[...,None]*.75;met=np.maximum(met,k2*.8);rau=rau-.1*k2
        rost=np.clip(fbm(q,30,40)*1.7-.75,0,1)*(blech|st);c=c+(hx('#4a2a17')-c)*rost[...,None]*.8;rau=np.where(vi,rau,rau+.25*rost);met=met*(1-.8*rost)
        dreck=np.clip((1-ao)*1.5+.35*n1+.1,0,1)*(1-vi);c=c*(1-.55*dreck)[...,None];sch=np.clip(sm(.5-y,0,.45)*(.65+n1*.7),0,1);c=c+(hx('#3b342a')-c)*sch[...,None]*.7
        c=np.where(stoff[...,None],c*(1+.16*welle(q,260,2)+.12*n1)[...,None],c)
        rau=np.where(vi,.05+.2*np.clip(n2-.35,0,1),np.clip(rau+.16*n1,.18,1));schirm=(x>.4)&(x<.5)&(y>1.03)&(y<1.12)&ist(GUMMI);c=mal(c,schirm*k_(np.abs(((y)*110)%1-.5)-.25,.05),'#d8891c')
        return np.clip(c,0,1),rau.astype(np.float32),np.clip(met,0,1).astype(np.float32)
    f.farbe=farbe
    f.meta=dict(gelenke=dict(becken=[0,1.0,0],brust=[0,1.2,0],kopf=[0,1.6,0],arm=[.205,1.455,-.005],uarm=[.345,1.2,-.03],hand=[.455,.985,.055],bein=[.1,.97,0],sch=[.118,.53,.02],fuss=[.122,.12,-.015]))
    return f
# ---- Alien: ein ausgezehrter Tiefseejäger auf vier zu langen Gliedern. Kein Auge, vorn ein Neunaugenmaul, das trinkt. ----
def alien():
    f=Figur();f.name='alien';T=[];H='#17120f';FL='#5a3a33';KN='#8d8268';NAG='#1f1a14'
    def a(g,p,k,c,s=0):
        for x in p if isinstance(p,list) else [p]:
            T.append((g,x,k,c))
            if s:T.append((g.replace('L','R'),x.sp(),k,c))
    a('rumpf',E([0,1.12,-.72],[.15,.17,.24]),.08,H);a('rumpf',kurve([[0,1.18,-.7],[0,1.27,-.4],[0,1.4,-.05],[0,1.52,.25]],.085,.11),.1,H);a('rumpf',E([0,1.3,.12],[.225,.27,.36],[.25,0,0]),.09,H);a('rumpf',E([0,1.03,-.3],[.085,.1,.3],[-.35,0,0]),.12,H)
    for i in range(7):   # Rippen und Dornfortsätze
        z=-.18+i*.085;r=.225-.018*abs(i-3);y=1.33+i*.025;a('rumpf',kurve([[.02,y+.2,z-.03],[r*.85,y+.08,z],[r*1.04,y-.1,z+.03],[r*.72,y-.27,z+.07],[.05,y-.33,z+.1]],.018,.011),.022,KN if i%2 else H,1)
    for i in range(9):
        t=i/8;z=-.82+t*1.12;y=1.25+.36*t-.05*math.sin(t*3.1);a('rumpf',K([0,y,z],[0,y+.13+.07*math.sin(t*3.1),z-.1],.032,.006),.035,KN)
    a('rumpf',kurve([[.05,1.55,-.55],[.15,1.72,-.4],[.17,1.8,-.12],[.09,1.74,.14]],.024,.01),.03,H,1)      # Bögen, die den Sack halten
    # Hals, Kopf: stumpfe Haube, Maulring mit Zähnen, Fühler
    a('kopf',kurve([[0,1.5,.3],[0,1.55,.52],[0,1.5,.74]],.1,.085),.07,H);a('kopf',E([0,1.5,.86],[.125,.13,.2]),.06,H);a('kopf',E([0,1.6,.8],[.085,.06,.2]),.04,KN)
    a('kopf',kurve([[.045,1.4,.4],[.06,1.4,.6],[.05,1.42,.78]],.017),.02,FL,1)
    a('kopf',Ring([0,1.47,1.035],.085,.034,[.12,0,0]),.03,FL)
    for ri,(rr,n,l) in enumerate(((.085,14,.06),(.06,10,.045))):
        for i in range(n):w=i/n*2*math.pi+ri*.2;a('kopf',K([math.cos(w)*rr,1.47+math.sin(w)*rr,1.045-ri*.035],[math.cos(w)*(rr-.035),1.47+math.sin(w)*(rr-.035),1.045-ri*.035+l*.55],.0095,.002),.006,KN)
    for s in range(4):w=.35+s*.42;a('kopf',kurve([[math.cos(w)*.11,1.47-math.sin(w)*.1,.98],[math.cos(w)*.2,1.45-math.sin(w)*.2,1.1],[math.cos(w)*.17,1.35-math.sin(w)*.27,1.22]],.013,.003),.018,FL,1)
    # Vorderglieder: Schulter, Ellbogen weit außen, Laufen auf Klauen
    a('armL',E([.23,1.44,.27],[.11,.14,.13]),.08,H,1);a('armL',K([.25,1.42,.28],[.62,1.12,.1],.066,.042),.05,H,1);a('armL',K([.29,1.47,.24],[.6,1.17,.06],.028,.018),.03,FL,1);a('armL',K([.62,1.12,.1],[.74,1.24,-.02],.03,.005),.03,KN,1)
    a('uarmL',K([.62,1.12,.1],[.62,.62,.36],.044,.05),.04,H,1);a('uarmL',K([.62,.62,.36],[.6,.14,.5],.05,.026),.04,H,1);a('uarmL',K([.655,1.0,.12],[.63,.35,.42],.016,.012),.02,FL,1)
    for i,(dx,dz) in enumerate(((-.12,.17),(.0,.24),(.11,.17),(.05,-.12))):a('handL',kurve([[.6,.14,.5],[.6+dx*.5,.12,.5+dz*.5],[.6+dx,.012,.5+dz]],.026,.006),.022,KN if i<3 else H,1)
    # Hinterglieder
    a('beinL',E([.13,1.08,-.72],[.09,.13,.13]),.07,H,1);a('beinL',K([.14,1.06,-.7],[.42,.92,-.3],.075,.045),.05,H,1);a('schL',K([.42,.92,-.3],[.4,.5,-.72],.045,.036),.04,H,1);a('schL',K([.4,.5,-.72],[.38,.12,-.74],.034,.024),.035,H,1);a('schL',K([.44,.93,-.29],[.52,1.03,-.2],.022,.005),.02,KN,1)
    for dx,dz in((-.09,.15),(.01,.2),(.1,.14)):a('fussL',kurve([[.38,.12,-.74],[.38+dx*.5,.09,-.74+dz*.5],[.38+dx,.01,-.74+dz]],.024,.006),.02,KN,1)
    f.teile=T;f.ab=[(E([0,1.47,1.08],[.05,.05,.13]),.015)];f.rillen=[];f.kasten=([-.86,-.012,-1.12],[.86,1.95,1.32]);f.fein=.0092;f.hart=34
    f.relief=lambda q:welle(q*np.array([1,1,.45],np.float32),34,3)*.0055+np.abs(welle(q,70,8))*.006+welle(q,170,5)*.0012-.002
    f.rumpf=lambda v:(lambda t:np.stack([1-t,t,0*t],1))(sm(v[:,2],-.55,-.05))
    far=np.stack([hx(t[3]) for t in T])
    def farbe(q,ao):
        D=np.stack([p(q) for _,p,_,_ in T]);w=np.exp(-(D-D.min(0))*130);w/=w.sum(0);c=np.tensordot(w,far,axes=(0,0)).reshape(q.shape);n=fbm(q,9,2);m=fbm(q,38,14);adern=np.exp(-(welle(q*np.array([1.2,1,.8],np.float32),24,31)/.05)**2)
        c=c*(1+.5*n+.35*m)[...,None];bauch=sm(1.32-q[...,1],0,.4)*(np.abs(q[...,0])<.24)*(q[...,1]>.7);c=c+(hx('#4d3b33')-c)*(bauch*.6)[...,None];c=c+(hx('#3d0f12')-c)*(adern*.45*(1-.5*n))[...,None]
        c=c*(.35+.65*ao)[...,None];rau=np.clip(.2+.22*m+.12*n,.06,.7);return np.clip(c,0,1),rau.astype(np.float32),np.zeros_like(rau,np.float32)
    f.farbe=farbe
    f.meta=dict(gelenke=dict(becken=[0,1.12,-.7],brust=[0,1.35,.05],kopf=[0,1.53,.42],arm=[.25,1.42,.28],uarm=[.62,1.12,.1],hand=[.6,.14,.5],bein=[.14,1.06,-.7],sch=[.42,.92,-.3],fuss=[.38,.12,-.74]))
    return f
if __name__=='__main__':
    for n in sys.argv[1:] or [*ROLLEN,'alien']:f=alien() if n=='alien' else marine(n);baue(f,N=1536 if n=='alien' else 1280,dreiecke=22000 if n=='alien' else 16000)
