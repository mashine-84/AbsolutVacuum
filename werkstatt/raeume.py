# Räume in Blender bauen, ihr Licht mit Cycles berechnen und beides fürs Spiel speichern.
# Aufruf: python3 werkstatt/raeume.py [--schnell] [klein] [raum …]
#   -> public/modelle/raum-<id>.bin + .webp (Lichtkarte), objekte.bin (Defekte, Waffen, Dach), stoff-*.webp (Metalle)
# --schnell rechnet das Licht grob, zum Ausprobieren. Einheit 1 = 1,2 m im Spiel, y oben, z nach vorn.
import moebel
from moebel import *
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, median_filter
rnd=np.random.RandomState(7);Rz=lambda a,b:a+(b-a)*rnd.rand()
RAEUME=['lager','kuehl','maschine','brut','schleuse','gang','bar','aufzug','kranken','quartier','kern','messe','waffen','funk','werkstatt','training']   # Raumarten, wie ARTEN in public/schiff.js. Die letzten fünf gehören zum Bergungsschiff
# Das Schiff wird ausgewürfelt, darum hat jeder Raum rechts, links und vorn eine Öffnung. Hinten nur, wo die Mitte der Rückwand frei ist.
# Das Spiel setzt je Öffnung einen Durchgang (gang_x, gang_z) oder ein verriegeltes Schott (schott_n, schott_e, schott_s) ein.
HINTEN={'lager','maschine','brut','gang','aufzug','kranken','quartier','messe'}   # wie hinten in ARTEN
# Lampen je Raum: Farbe, Stärke, zweite Farbe
LICHT=dict(lager=('#ffd2a0',1.0,'#ff8a2a'),kuehl=('#bfe0ff',1.1,'#6fb4ff'),maschine=('#ffc27a',.9,'#ff5a1e'),brut=('#c8d68a',.55,'#7a9a3a'),schleuse=('#dfeaff',1.1,'#ff3a1e'),gang=('#e6e2d0',.9,'#ffb050'),bar=('#ffb060',.95,'#ff7a28'),aufzug=('#e8f0ff',1.1,'#ffb030'),kranken=('#e4fbff',1.3,'#8fe0d0'),quartier=('#ffcf98',.75,'#ff9040'),kern=('#ffe0c8',.8,'#ff4a20'),messe=('#ffd6a6',1.0,'#ff9a40'),waffen=('#ffe6c4',1.0,'#ff8a30'),funk=('#bfeee0',.85,'#3fd0a0'),werkstatt=('#ffdcae',1.05,'#ff8a2a'),training=('#e6ecf2',1.0,'#ff6a3a'))
ROHR='#5b3a22';W,D=2.6,1.95

# ---------- Hülle ----------
def quer(x0,x1,y,z,r,c):return Z(x0,y,z,r,x1-x0,c,min(.012,r*.3),(0,0,-math.pi/2),n=12)
def rohre(x0,x1,z,o):       # Leitungen oben an der Wand, mit Schellen
    y=1.78
    for r in(.07,.035,.035,.05,.02,.02):
        o.append(quer(x0,x1,y,z+r,r,[METD,STH,ROHR,STD,SCHW,'#6b5a2a'][rnd.randint(6)]))
        for x in np.arange(x0+.2,x1,Rz(.5,.9)):o.append(B(x,y-r-.012,z,.05,2*r+.024,2*r+.03,MET,.008))
        y-=r*2+.045
def krams(x,y,z,b,h,o,n=9): # Kleinteile auf einer Platte
    for _ in range(n):
        w,k=Rz(.05,.3)*b,Rz(.05,.28)*h;px,py=x+Rz(-.5,.5)*(b-w),y+Rz(0,1)*(h-k);a=rnd.randint(5)
        if a<2:o.append(B(px,py,z,w,k,Rz(.02,.07),[ST,STH,STD,METD][rnd.randint(4)],.008))
        elif a==2:o+=[B(px,py+i*.028,z+.01,w,.012,.03,SCHW,.003) for i in range(3)]
        elif a==3:o.append(Z(px,py,z+.01,.02+.02*rnd.rand(),k,METD,.006,n=10))
        else:o.append(Z(px,py,z,.025,.035,MET,.006,(math.pi/2,0,0),n=12))
def feld(x,z,b,art,o,li,l): # ein Wandfeld zwischen zwei Spanten
    o.append(B(x,0,z-.06,b,2.1,.08,STD,.01))
    if art==0:o+=[B(x+(i-.5)*b*.44,.16+j*.36,z,b*.42,.34,.09,POL,.045) for i in range(2) for j in range(3)]      # Polster
    elif art==1:                                                                                                # Technik
        o.append(B(x,.14,z,b*.88,1.1,.06,ST,.02));krams(x,.2,z+.03,b*.8,.95,o,16);li+=[B(x+Rz(-.3,.3)*b,Rz(.4,1.1),z+.075,.035,.02,.02,[l[2],'#d8901c','#b8d8a0'][rnd.randint(3)],0) for _ in range(3)]
    elif art==2:o+=[B(x,.14,z,b*.88,1.1,.05,ST,.02),B(x,.24,z+.012,b*.7,.85,.03,SCHW,.01)]+[B(x,.28+i*.085,z+.035,b*.68,.012,.07,METD,.004,(.5,0,0)) for i in range(9)]   # Lüftung
    else:                                                                                                       # senkrechte Rohre
        for i in range(4):r=Rz(.03,.07);px=x+(i-1.5)*b*.21;o+=[Z(px,0,z+.06,r,1.45,[METD,STD,ROHR,STH][i],.01,n=12),B(px,Rz(.3,1.1),z,2*r+.05,.05,.16,MET,.008)]
    o.append(B(x,1.3,z,b*.92,.09,.1,STH,.02))
def spant(x,z,o):o+=[B(x,0,z+.02,.13,2.12,.2,ST,.025),B(x,0,z+.09,.18,.32,.2,STH,.04),B(x,1.55,z+.1,.09,.6,.16,STH,.03,(-.35,0,0))]
def tuer(z,o,li):           # Schott in der Rückwand
    for s in(1,-1):
        o+=[B(s*.72,0,z,.2,1.75,.34,STH,.035),B(s*.72,0,z,.26,.24,.42,ST,.04),B(s*.6,1.42,z,.34,.16,.3,STH,.03,(0,0,s*.785))]
        o+=[B(s*.618,.35+i*.14,z,.012,.07,.3,WARN if i%2 else SCHW,0) for i in range(6)]
    o+=[B(0,1.66,z,1.6,.26,.36,ST,.04),B(0,1.7,z+.17,.7,.13,.06,STD,.015)];krams(-.45,1.7,z+.18,.3,.16,o,4);li.append(B(0,1.735,z+.205,.34,.035,.012,'#ffb040',0))
def huelle(name,o,li):
    l=LICHT[name];nach={'w','e','s'}|({'n'} if name in HINTEN else set())
    o+=[B(0,-.14,0,5.2,.14,3.9,'#8d8d88',.01,mat=1),B(0,-.3,0,5.5,.16,4.2,SCHW,.02)]
    o+=[B(-2.35+i*.19,0,-1.66,.14,.022,.3,METD,.004) for i in range(26) if not('n' in nach and abs(-2.35+i*.19)<.75)]     # Kabelkanal
    z=-D
    for x0,x1 in([(-W,-.82),(.82,W)] if 'n' in nach else [(-W,W)]):
        n=max(1,round((x1-x0)/.9));b=(x1-x0)/n
        for i in range(n):feld(x0+(i+.5)*b,z,b,rnd.randint(4),o,li,l);spant(x0+i*b,z,o)
        spant(x1,z,o);rohre(x0,x1,z,o)
    o+=[B(0,2.08,z+.05,5.4,.14,.42,ST,.03),B(0,2.22,z-.02,5.4,.02,.5,SCHW,0)]
    if 'n' in nach:tuer(z,o,li)
    for x in((-1.75,1.75) if 'n' in nach else (-1.6,0,1.6)):    # Leuchtröhren in Käfigen
        o+=[B(x,1.98,z+.22,.8,.05,.16,METD,.015)]+[B(x+k*.13,1.9,z+.25,.012,.09,.1,METD,0) for k in range(-3,4)];li.append(B(x,1.93,z+.25,.72,.045,.045,l[0],.01))
    for s,t in((-1,'w'),(1,'e')):                               # Seitenwände auf Brusthöhe geschnitten, Schnittkante schwarz
        for z0,z1 in([(-D,-.8),(.8,D)] if t in nach else [(-D,D)]):
            m,b=(z0+z1)/2,z1-z0;o+=[B(s*(W+.06),0,m,.12,1.0,b,STD,.01),B(s*(W+.06),1.0,m,.2,.025,b+.04,SCHW,0),B(s*(W-.03),.1,m,.05,.34,b*.94,ST,.02),B(s*(W-.03),.5,m,.05,.38,b*.94,POL,.03),Z(s*(W-.09),.93,z0,.035,b,ROHR,.008,(math.pi/2,0,0),n=10)]
            o+=[B(s*(W-.02),0,k,.16,1.0,.13,STH,.025) for k in np.linspace(z0,z1,max(1,round(b/.9))+1)]
        if t in nach:
            for k in(1,-1):o+=[B(s*W,0,k*.76,.36,1.0,.2,STH,.035),B(s*W,1.0,k*.76,.4,.02,.24,SCHW,0)]+[B(s*W,.2+i*.14,k*.655,.3,.07,.012,WARN if i%2 else SCHW,0) for i in range(5)];li.append(B(s*(W-.19),.8,k*.76,.012,.05,.09,'#ffb040',0))
    for x0,x1 in([(-W,-.8),(.8,W)] if 's' in nach else [(-W,W)]):o+=[B((x0+x1)/2,0,D+.06,x1-x0+.1,.26,.12,STD,.015),B((x0+x1)/2,.26,D+.06,x1-x0+.14,.02,.18,SCHW,0),quer(x0+.05,x1-.05,.16,D-.03,.035,METD)]
    for _ in range(5):                                          # Kabel am Boden
        p=[[Rz(-2.3,2.3),Rz(-1.5,-1.1)]]
        for _ in range(5):p.append([float(np.clip(p[-1][0]+Rz(-.35,.35),-2.5,2.5)),float(np.clip(p[-1][1]+Rz(-.2,.22),-1.6,-.7))])
        for a,b in zip(p,p[1:]):dx,dz=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dz)+1e-6;o.append(Z(a[0],.018,a[1],.016,L+.01,SCHW,0,('q',dx/L,dz/L),n=8))
    for _ in range(9):s=Rz(.03,.09);o.append(B(Rz(-2.3,2.3),0,Rz(-1.5,1.7) if rnd.rand()<.3 else Rz(-1.6,-1.2),s*1.6,s,s,[STD,METD,ROHR][rnd.randint(3)],.006,(0,Rz(0,3),0)))
def dach():
    o=[B(0,1.0,0,5.56,.16,4.16,'#1b1d1b',.03),B(0,0,-2.0,5.5,1.0,.1,'#121312',.01),B(0,0,2.03,5.5,1.0,.1,'#121312',.01),B(-2.72,0,0,.1,1.0,4.1,'#121312',.01),B(2.72,0,0,.1,1.0,4.1,'#121312',.01)]
    o+=[B(-2.03+i*1.355,1.15,-1.36+j*1.36,1.3,.04,1.3,['#222522','#1d201e','#272a26'][(i*2+j)%3],.02) for i in range(4) for j in range(3)]
    o+=[B(Rz(-2.5,2.5),1.18,Rz(-1.8,1.8),Rz(.08,.5),Rz(.03,.13),Rz(.08,.4),['#262926','#1d1f1d','#30302a'][rnd.randint(3)],.012) for _ in range(26)]
    return o+[quer(-2.7,2.7,1.27,-1.2,.06,'#2a2d2a'),quer(-2.7,2.7,1.25,-1.05,.03,'#3a2a1c'),quer(-2.7,2.7,1.26,.9,.05,'#242724')]
KLEIN=dict(energiekern=OBJ.pop('energiekern'),riss=OBJ.pop('riss'),rohr=OBJ.pop('rohr'),sicherung=OBJ.pop('sicherung'),dach=dach())
# Durchgänge zwischen zwei Räumen (Ursprung in der Mitte) und Schotts für Öffnungen, hinter denen nichts liegt
KLEIN['gang_x']=[B(0,-.14,0,1.06,.13,1.3,'#777771',.005,mat=1)]+[x for k in(1,-1) for x in(B(0,0,k*.7,1.04,.55,.1,STD,.015),B(0,.55,k*.7,1.04,.02,.16,SCHW,0),B(0,0,k*.68,.12,.6,.12,STH,.02))]
KLEIN['gang_z']=[B(0,-.14,0,1.3,.13,1.1,'#777771',.005,mat=1)]+[x for k in(1,-1) for x in(B(k*.7,0,0,.1,.55,1.08,STD,.015),B(k*.7,.55,0,.16,.02,1.08,SCHW,0))]
KLEIN['schott_n']=[B(k*.312,0,0,.61,1.66,.12,ST,.02) for k in(1,-1)]+[B(k*.312,.18+i*.5,.07,.5,.36,.05,STH,.03) for k in(1,-1) for i in range(3)]+[B(0,0,.075,.05,1.66,.04,SCHW,0),B(0,.78,.12,1.16,.12,.07,WARN,.015),B(0,.81,.16,.2,.06,.04,SCHW,.01)]+[Z(k*.5,.84,.13,.05,.06,METD,.01,(math.pi/2,0,0),n=12) for k in(1,-1)]
KLEIN['schott_e']=[B(0,0,0,.14,1.0,1.34,ST,.02),B(0,1.0,0,.2,.025,1.36,SCHW,0)]+[B(k*.08,.12+j*.44,i*.32,.05,.36,.56,STH,.03) for k in(1,-1) for i in(1,-1) for j in range(2)]+[B(k*.12,.5,0,.05,.1,1.2,WARN,.012) for k in(1,-1)]
KLEIN['schott_s']=[B(0,0,0,1.62,.26,.12,STD,.015),B(0,.26,0,1.64,.02,.18,SCHW,0)]
# Waffen und Werkzeug in Metern: Lauf nach +z, Griff bei 0/0/0, vordere Hand bei z=.3
LAUF=(math.pi/2,0,0);SW='#17181a'
KLEIN['w_schuetze']=[B(0,-.03,.08,.055,.1,.42,'#23262a',.01),B(0,.07,.1,.03,.035,.3,'#15171a',.006),Z(0,.03,.29,.019,.38,'#3a3d40',.004,LAUF,n=12),Z(0,.03,.33,.034,.2,'#1c1e20',.006,LAUF,n=12),Z(0,.03,.66,.027,.06,'#101112',.004,LAUF,n=12),B(0,-.13,0,.032,.12,.05,SW,.01,(.25,0,0)),B(0,-.16,.14,.07,.15,.11,'#3b3f34',.012),B(0,-.05,-.2,.04,.1,.2,SW,.012),B(0,-.06,.33,.05,.05,.14,SW,.012)]+[B(0,.03,.35+i*.045,.075,.014,.014,'#0c0d0e',0) for i in range(4)]
KLEIN['w_panzer']=[B(0,-.04,.08,.075,.12,.34,'#2b2925',.012),Z(.021,.03,.22,.024,.42,'#45474a',.004,LAUF,n=14),Z(-.021,.03,.22,.024,.42,'#45474a',.004,LAUF,n=14),B(0,-.045,.33,.075,.055,.2,'#4a3826',.015),B(0,-.13,0,.035,.12,.055,'#3a2c1e',.012,(.3,0,0)),B(0,-.08,-.17,.045,.12,.2,'#3a2c1e',.02,(.15,0,0)),B(0,.055,.4,.02,.02,.05,'#0c0d0e',.004)]
KLEIN['w_techniker']=[B(0,-.04,.08,.07,.11,.3,'#6e5a20',.014),Z(0,.015,.22,.025,.3,'#7b7d7e',.004,LAUF,n=12),Z(0,.015,.5,.014,.12,'#2a2b2c',.003,LAUF,n=10),B(0,-.13,0,.035,.12,.05,SW,.01,(.25,0,0)),Z(.055,-.05,.02,.032,.24,ROT,.01,LAUF,n=14),B(0,-.055,.32,.05,.05,.12,SW,.012),Z(0,.075,.02,.012,.22,MET,.003,LAUF,n=8)]
KLEIN['w_funker']=[B(0,-.03,.06,.05,.09,.3,'#1f2523',.01),B(0,.06,.06,.028,.03,.16,'#0f1110',.006),Z(0,.03,.21,.02,.22,'#3a3d40',.004,LAUF,n=12),Z(0,.03,.43,.026,.05,'#101112',.004,LAUF,n=12),B(0,-.13,0,.032,.12,.05,SW,.01,(.25,0,0)),B(0,-.15,.11,.034,.15,.05,'#2a2d2a',.008,(.15,0,0)),B(0,-.05,-.14,.035,.08,.12,SW,.012),B(0,-.06,.27,.04,.05,.1,SW,.012)]
# Gegenstände der Missionen, Einheit wie die Räume
KLEIN['kiste']=[B(0,0,0,.42,.26,.3,'#5e5b45',.02),B(0,.07,0,.44,.03,.32,STD,.006),B(0,.2,0,.44,.03,.32,STD,.006),B(0,.26,0,.2,.02,.05,MET,.006),B(0,.1,.152,.16,.07,.008,BIER,0)]
KLEIN['ladung']=[B(0,0,0,.3,.12,.22,'#3b3f34',.02)]+[Z(-.1+i*.05,.12,.02,.022,.16,'#7a2a1c',.004,LAUF,n=10) for i in range(5)]+[B(.07,.12,-.05,.1,.05,.07,SCHW,.006)]
KLEIN['hebel']=[B(0,0,0,.3,.7,.2,STD,.02),B(0,.7,0,.34,.05,.24,MET,.012),B(-.0,.3,.1,.2,.3,.02,'#a8791c',.005),Z(0,.72,.02,.022,.34,MET,.005,(-.55,0,0),n=10),Z(0,1.0,-.155,.045,.1,ROT,.02,(-.55,0,0),n=12)]
KLEIN['w_sanitaeter']=[B(0,-.03,.07,.055,.09,.28,'#a9a594',.014),Z(0,.02,.2,.028,.18,BIER,.006,LAUF,n=14),Z(0,.02,.38,.012,.14,MET,.003,LAUF,n=10),B(0,-.12,0,.033,.11,.05,SW,.01,(.25,0,0)),B(0,.06,.08,.05,.03,.1,'#0c0d0e',.006),B(0,-.055,.3,.045,.045,.12,SW,.012)]

# Fundstücke (public/ausruestung.js): Waffen wie oben, Geräte in Metern um ihre Mitte, dazu die Kiste, auf der sie im Raum liegen
KLEIN['w_schrot']=[B(0,-.04,.05,.06,.1,.26,'#26282a',.012),Z(0,.035,.17,.024,.6,'#4a4c4e',.004,LAUF,n=14),Z(0,-.012,.17,.02,.5,'#33353a',.004,LAUF,n=12),B(0,-.045,.4,.07,.07,.2,'#5a3a20',.018),B(0,-.13,-.02,.035,.12,.055,'#5a3a20',.012,(.35,0,0)),B(0,-.09,-.2,.045,.12,.24,'#5a3a20',.02,(.12,0,0)),B(0,.058,.74,.012,.02,.02,WARN,.002)]+[Z(.04,-.03,-.02+i*.035,.011,.05,ROT,.002,n=8) for i in range(5)]
KLEIN['w_flammen']=[B(0,-.04,.08,.07,.1,.36,'#3a3d3a',.014),Z(0,.03,.24,.02,.42,MET,.004,LAUF,n=12),Z(0,.03,.66,.038,.09,'#1a1512',.006,LAUF,r2=.026,n=14),Z(0,-.02,.6,.009,.14,BIER,.002,LAUF,n=8),B(0,-.13,0,.033,.12,.05,SW,.01,(.25,0,0)),Z(0,-.11,.14,.05,.24,ROT,.02,LAUF,n=18),Z(0,-.11,.19,.053,.03,WARN,.004,LAUF,n=18),B(0,-.05,-.14,.04,.08,.14,SW,.012)]+[Z(0,.03,.34+i*.05,.03,.012,'#2a2b2c',.002,LAUF,n=12) for i in range(4)]
KLEIN['w_bolzen']=[B(0,-.02,.05,.045,.075,.24,'#2c3436',.01),Z(0,.025,.17,.032,.3,'#15171a',.008,LAUF,n=16),B(0,-.12,0,.032,.12,.05,SW,.01,(.25,0,0)),B(0,.056,.06,.02,.02,.14,'#0c0d0e',.004),Z(0,-.03,.17,.012,.12,MET,.003,LAUF,n=8),B(0,-.055,.24,.04,.04,.1,SW,.012)]
KLEIN['g_schweiss']=[Z(-.04,-.13,0,.04,.24,'#2f5f86',.015,n=16),Z(.045,-.13,0,.04,.24,ROT,.015,n=16),Z(-.04,.11,0,.014,.04,MET,.003,n=8),Z(.045,.11,0,.014,.04,MET,.003,n=8),B(0,-.04,.0,.19,.03,.095,SCHW,.006),Z(.0,-.06,.07,.012,.2,MET,.003,(.5,0,0),n=8)]
KLEIN['g_melder']=[B(0,-.09,0,.12,.17,.05,'#2a2f2a',.012),B(0,-.02,.027,.095,.08,.006,'#5fe08a',.002),Z(.045,.07,0,.007,.12,SW,.002,n=8),B(-.02,-.07,.027,.05,.02,.006,WARN,.002),B(.03,-.07,.027,.02,.02,.006,ROT,.002)]
KLEIN['g_granate']=[Z(x,-.07,0,.034,.12,'#4a5236',.014,n=16) for x in(-.045,.045)]+[Z(x,-.03,0,.036,.02,WARN,.003,n=16) for x in(-.045,.045)]+[Z(x,.05,0,.014,.035,MET,.003,n=10) for x in(-.045,.045)]+[B(0,-.05,-.03,.17,.04,.02,SCHW,.004)]
KLEIN['g_tank']=[Z(0,-.12,0,.055,.22,'#c98a2c',.02,n=18),Z(0,-.13,0,.06,.03,STD,.005,n=18),Z(0,.09,0,.06,.03,STD,.005,n=18),Z(0,.12,0,.018,.04,MET,.004,n=10),B(0,-.06,.05,.05,.1,.02,SCHAUM,.004)]
KLEIN['g_platte']=[B(0,-.17,0,.34,.36,.05,'#3b3f3a',.025),B(0,-.13,.028,.26,.28,.02,'#565b52',.015),B(0,.02,.042,.24,.03,.012,WARN,.003)]+[Z(x,y,.03,.012,.02,MET,.003,LAUF,n=8) for x in(-.14,.14) for y in(-.13,.15)]
KLEIN['fundkiste']=[B(0,0,0,.72,.3,.44,'#3f4637',.025),B(0,.28,0,.75,.05,.47,STD,.012),B(0,.12,.222,.2,.09,.012,BIER,.004)]+[B(x,0,0,.05,.34,.48,METD,.01) for x in(-.27,.27)]

# ---------- Metalle, kachelnd ----------
def stoffe(N=1024):
    R=np.random.RandomState(3);y,x=np.mgrid[0:N,0:N];rausch=lambda s:(lambda a:(a-a.mean())/a.std())(gf(R.randn(N,N),s,mode='wrap'));mix=lambda al,c,m:al+(np.array(c)-al)*np.clip(m,0,1)[...,None]
    grob,mittel,fein=rausch(60)+.6*rausch(25),rausch(9)+.6*rausch(4),rausch(1.1);kr=np.zeros((N,N))
    for _ in range(420):
        a,b=R.rand(2)*N;w=R.randn()*.5+(R.rand()<.3)*1.5;i=np.arange(int(R.rand()**2*150+12));kr[(b+np.sin(w)*i).astype(int)%N,(a+np.cos(w)*i).astype(int)%N]=R.rand()
    kr=np.clip(gf(kr,.7,mode='wrap')*2,0,1);lauf=np.maximum(gf(np.maximum(R.randn(N,N)-2.6,0),(0,1.2),mode='wrap'),0);lauf=sum(np.roll(lauf,k*4,0)*(1-k/70) for k in range(70));lauf=np.clip(gf(lauf/np.percentile(lauf,99.7),(3,1),mode='wrap'),0,1)
    def fertig(name,h,al,ra,me,k):
        gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.stack([-gx,gy,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
        for a,s,q in((al,'farbe',88),(n*.5+.5,'relief',90),(np.stack([np.ones_like(ra),ra,me],-1),'rau',84)):Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(AUS+f'stoff-{name}-{s}.webp',quality=q,method=6)
    h=np.zeros((N,N))       # Wandblech: Platten mit Fugen und Schrauben
    for a,b,c,d in((0,0,640,384),(640,0,384,384),(0,384,384,640),(384,384,640,320),(384,704,320,320),(704,704,320,320)):
        ix,iy=x-a,y-b;e=np.minimum(np.minimum(ix,c-1-ix),np.minimum(iy,d-1-iy));h=np.where(e>=0,np.clip(e/5,0,1)*3+R.rand()*.6,h)
        for sx in(26,c-26):
            for sy in(26,d-26):q=np.hypot(ix-sx,iy-sy);h=np.where(q<9,h+1.6*np.sqrt(np.clip(1-(q/9)**2,0,1)),h)
    fuge=np.clip(1-h/3,0,1);ab=np.clip((mittel*.5+fein*.35+grob*.5-1.15)*1.6,0,1);rost=np.clip((grob*.7+mittel*.55-1.35)*1.4+fuge*.35,0,1)
    al=np.stack([.74+.05*grob+.035*mittel+.03*fein]*3,-1)*((1-.5*fuge)*(1-.42*lauf))[...,None];al=mix(al,[.98,.97,.93],ab*.55+kr*.5);al=mix(al,[.42,.25,.15],rost*.7)
    fertig('wand',h+.35*mittel+.12*fein-1.1*kr-ab*.7,al,np.clip(.56+.1*mittel+.05*fein+.25*rost-.22*ab-.12*lauf+.1*fuge,.12,1),np.clip(.35+.55*ab+.3*kr-.5*rost,0,1),.42)
    h=np.zeros((N,N));z=64  # Boden: Tränenblech, nass in den Senken
    for i in range(N//z):
        for j in range(N//z):u,v=x-(i+.5)*z,y-(j+.5)*z;a=.785 if (i+j)%2 else -.785;h=np.maximum(h,np.sqrt(np.clip(1-((u*np.cos(a)+v*np.sin(a))/23)**2-((v*np.cos(a)-u*np.sin(a))/6.5)**2,0,1))*3)
    fug=np.minimum(np.minimum(x%512,511-x%512),np.minimum(y%512,511-y%512));h=np.where(fug<4,-2.5,h);nass=np.clip((grob*.9+mittel*.1-.2)*.9,0,1);ab=np.clip(h/3,0,1)*np.clip(.6+.4*mittel,0,1);rost=np.clip((rausch(16)+.5*fein-1.6)*1.2,0,1)
    al=np.stack([.5+.06*grob+.05*mittel+.03*fein]*3,-1);al=mix(al,[.85,.84,.8],ab*.5+kr*.3);al=mix(al,[.3,.18,.11],rost*.7)*((1-.2*nass)*np.where(fug<4,.35,1))[...,None]
    fertig('boden',h*(1-.55*nass)+(.3*mittel+.1*fein)*(1-nass),al,np.clip(.62+.07*mittel+.2*rost-.2*ab-.5*nass,.08,1),np.clip(.4+.5*ab-.4*rost,0,1),.4);print('Metalle fertig',flush=True)

# ---------- Blender ----------
def verbinde(name,teile):
    os_=[form(t) for t in teile]
    for o in os_:[o.data.materials.append(m) for m in MATS]
    bpy.ops.object.select_all(action='DESELECT');[o.select_set(True) for o in os_];bpy.context.view_layer.objects.active=os_[0]
    if len(os_)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.name=name;bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35));bpy.ops.object.convert(target='MESH');return o
def ho(q,a,k,n):v=np.empty(n*k,np.float32);q.foreach_get(a,v);return v.reshape(-1,k)
def pack(o,ao=False,uv2=False):   # Netz mit Kasten-UV, Farbe und wahlweise UV der Lichtkarte, sortiert nach Metall
    me=o.data;me.calc_loop_triangles();n=len(me.loops);m=len(me.loop_triangles);pz=len(me.polygons)
    def hi(q,a,l):v=np.empty(l,np.int32);q.foreach_get(a,v);return v
    P=ho(me.vertices,'co',3,len(me.vertices))[hi(me.loops,'vertex_index',n)];N=ho(me.corner_normals,'vector',3,n);C=ho(me.color_attributes['Farbe'].data,'color',4,n)[:,:3]
    if ao:C=C*(1-(1-np.clip(ho(me.color_attributes['Schatten'].data,'color',4,n)[:,:1],0,1))*.85)
    ax=np.repeat(np.abs(ho(me.polygons,'normal',3,pz)).argmax(1),hi(me.polygons,'loop_total',pz));UV=np.where((ax==0)[:,None],P[:,[2,1]],np.where((ax==1)[:,None],P[:,[0,2]],P[:,[0,1]]))*.55;U2=ho(me.uv_layers['licht'].data,'uv',2,n) if uv2 else np.zeros((n,2),np.float32)
    s=np.c_[np.round(P,4),np.round(N,2),np.round(C,2),np.round(UV,3),np.round(U2,5)];_,e,inv=np.unique(s,axis=0,return_index=True,return_inverse=True);T=inv.reshape(-1)[hi(me.loop_triangles,'loops',m*3)].reshape(-1,3);M=hi(me.polygons,'material_index',pz)[hi(me.loop_triangles,'polygon_index',m)];T=np.concatenate([T[M==0],T[M==1]])
    k=dict(name=o.name,ecken=len(e),index=int(T.size),boden=int((M==1).sum()*3))
    return k,b''.join([P[e].astype('<f4').tobytes(),UV[e].astype('<f4').tobytes(),(np.clip(U2[e],0,1)*65535+.5).astype('<u2').tobytes(),(np.clip(N[e],-1,1)*32767).astype('<i2').tobytes(),(np.clip(C[e],0,1)*255+.5).astype('u1').tobytes()]),T.astype('<u4').tobytes()
def schreibe(datei,stuecke):
    kopf,roh=[],b''
    for k,a,b in stuecke:k['ab']=len(roh);kopf.append(k);roh+=a+b'\0'*(-len(a)%4)+b
    js=json.dumps(kopf).encode();js+=b' '*(-len(js)%4);open(AUS+datei,'wb').write(struct.pack('<I',len(js))+js+roh);return(len(js)+len(roh))//1024
def leer():[bpy.data.objects.remove(o) for o in list(bpy.data.objects)]
def raum(name,proben,N):
    t0=time.time();leer();rnd.seed(sum(map(ord,name)));o,li=[],[];huelle(name,o,li);o+=OBJ['kernkammer' if name=='kern' else name];st=LICHT[name][1]
    if name=='kern':o+=[(e[0],(e[1][0],e[1][1],e[1][2]-.75),*e[2:]) for e in OBJ['reaktor']];li.append(Z(0,.42,-.75,.2,1.15,'#ff6a30',.02,n=20))
    li+=dict(bar=[B(.6,.13,-.665,2.4,.012,.012,'#ff8a30',0),B(.6,1.5,-1.86,1.5,.05,.03,'#ff6a20',0)],kuehl=[B(x,1.44,-1.5,.95,.02,.06,'#a8d4ff',0) for x in(-1.75,0,1.75)],kranken=[B(1.17,.62,-1.385,.5,.1,.02,'#8fffe0',0)],schleuse=[Z(s*1.05,1.45,-1.72,.06,.09,'#ff2a12',.02,n=12) for s in(1,-1)],messe=[B(0,.645,-.78,1.44,.008,.44,'#5e3a12',0)],waffen=[B(0,1.74,-1.5,3.9,.03,.05,'#ffd9a0',0)],funk=[B(x,.64,-1.505,.48,.36,.012,c,0) for x,c in((-1.2,'#2f8f70'),(-.6,'#c07a20'),(.6,'#2f8f70'),(1.2,'#3a9a88'))]+[Z(0,.84,-1.47,.24,.012,'#2fae80',0,(math.pi/2,0,0),n=30)],aufzug=[B(0,1.4,-1.42,3.2,.03,.03,'#ffc060',0)]).get(name,[])
    M=verbinde('raum',o);L=verbinde('licht',li);bpy.ops.object.select_all(action='DESELECT');M.select_set(True);bpy.context.view_layer.objects.active=M
    M.data.uv_layers.active=M.data.uv_layers.new(name='licht');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.0012,area_weight=0);bpy.ops.object.mode_set(mode='OBJECT')
    im=bpy.data.images.new('l',N,N,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color'
    for m in MATS:k=m.node_tree.nodes['bild'];k.image=im;m.node_tree.nodes.active=k
    LM.node_tree.nodes['Emission'].inputs['Strength'].default_value=13*st;L.data.materials.clear();L.data.materials.append(LM);[setattr(p,'material_index',0) for p in L.data.polygons]
    def flaeche(p,g,e,c):d=bpy.data.lights.new('a','AREA');d.size=g;d.energy=e;d.color=hx(c)**2.2;q=bpy.data.objects.new('a',d);bpy.context.collection.objects.link(q);q.location=p;q.rotation_euler=(Vector((0,0,-.2))-Vector(p)).to_track_quat('-Z','Y').to_euler()
    flaeche((.4,3.1,.3),.7,62*st,LICHT[name][0]);flaeche((-2.4,2.2,1.4),.4,13,LICHT[name][2])
    sc.cycles.samples=proben;sc.render.bake.margin=4;bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'})
    a=np.empty(N*N*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(N,N,4)[::-1,:,:3];a=np.stack([median_filter(a[...,i],3) for i in range(3)],-1)      # leicht entrauschen
    Image.fromarray((np.sqrt(np.clip(a/4,0,1))*255+.5).astype(np.uint8)).save(AUS+f'raum-{name}.webp',quality=86,method=6);bpy.data.images.remove(im)      # Wurzel gespeichert, das Spiel quadriert
    print(name,len(M.data.polygons),'Flächen',schreibe(f'raum-{name}.bin',[pack(M,uv2=True),pack(L)]),'KB',round(float(a.mean()),3),'hell',round(time.time()-t0,1),'s',flush=True)
def kleinteile():
    s=[]
    for n,t in KLEIN.items():leer();o=verbinde(n,t);c=o.data.color_attributes;c.new('Schatten','FLOAT_COLOR','CORNER');c.active_color=c['Schatten'];sc.cycles.samples=32;bpy.ops.object.bake(type='AO',target='VERTEX_COLORS');s.append(pack(o,ao=True))
    print('objekte',schreibe('objekte.bin',s),'KB',flush=True)
if __name__=='__main__':
    arg=[a for a in sys.argv[1:] if a[0]!='-'];schnell='--schnell' in sys.argv;os.makedirs(AUS,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';w=bpy.data.worlds.new('w');sc.world=w;w.light_settings.distance=.6;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.012,.02,.022,1)
    def farbe(nt):c=nt.nodes.new('ShaderNodeVertexColor');c.layer_name='Farbe';g=nt.nodes.new('ShaderNodeGamma');g.inputs[1].default_value=2.2;nt.links.new(c.outputs[0],g.inputs[0]);return g.outputs[0]
    for n in('wand','boden'):m=bpy.data.materials.new(n);m.use_nodes=True;nt=m.node_tree;nt.links.new(farbe(nt),nt.nodes['Principled BSDF'].inputs['Base Color']);nt.nodes.new('ShaderNodeTexImage').name='bild';MATS.append(m)
    LM=bpy.data.materials.new('licht');LM.use_nodes=True;nt=LM.node_tree;nt.nodes.clear();e=nt.nodes.new('ShaderNodeEmission');e.name='Emission';nt.links.new(farbe(nt),e.inputs[0]);nt.links.new(e.outputs[0],nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    if not arg or 'klein' in arg:stoffe();kleinteile()
    for n in [a for a in arg if a!='klein'] or ([] if arg else RAEUME):raum(n,24 if schnell else 160,512 if schnell else 1024)
