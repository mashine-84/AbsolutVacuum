# Die vier Marines des Mocks. Aufruf: python3 werkstatt/marines.py techniker schuetze sanitaeter panzer
# (braucht: pip install bpy scikit-image scipy pillow). Maße wie die Figuren aus Party, damit public/modelle.js sie bewegt.
import sys, math
from figurenbau import *
G='#27332f';MET='#8fa39a';LED='#4a3324';BIER='#eda321'
ROLLEN=dict(
    techniker=dict(c='#3b93c4',d='#1f5674',haut='#c98d63',iris='#3b6b4a',braue='#2b1a12'),
    schuetze=dict(c='#dd6237',d='#8a3018',haut='#f0c3a0',iris='#3577a8',braue='#8a4a1e'),
    sanitaeter=dict(c='#ece6d4',d='#d8322a',haut='#7d4e33',iris='#4a2a14',braue='#1a0f0a'),
    panzer=dict(c='#8d76c2',d='#4b3a78',haut='#dba57e',iris='#5b6f7a',braue='#3a3532'))
def marine(name):
    r=ROLLEN[name];C,D,H=r['c'],r['d'],r['haut'];f=Figur();f.name=name;T=[];dick=name=='panzer'
    def a(g,p,k,c,s=0):
        T.append((g,p,k,c))
        if s:T.append((g.replace('L','R'),p.sp(),k,c))
    # Rumpf: Unteranzug, Brustpanzer, Bauchplatten, Gürtel, Tragegestell für den Tank
    a('rumpf',E([0,.72,0],[.29,.27,.24]),.05,G);a('rumpf',Q([0,1.06,.01],[.335 if dick else .305,.235,.25],.13),.015,C)
    a('rumpf',Q([0,.815,.02],[.255,.07,.225],.05),.012,D);a('rumpf',Q([0,.655,0],[.285,.048,.245],.04),.01,LED);a('rumpf',Q([0,.655,.245],[.062,.05,.03],.015),.006,BIER)
    a('rumpf',Q([0,1.1,.255],[.135,.085,.03],.022),.008,D if name!='sanitaeter' else C);a('rumpf',Q([0,1.08,-.27],[.21,.27,.055],.04),.012,MET)
    for x in(.185,-.185):a('rumpf',Q([x,.64,.2],[.055,.075,.06],.02),.01,LED)
    a('rumpf',Ring([0,1.345,.01],.205,.055,[math.pi/2,0,0]),.012,MET)
    # Kopf: Helm mit offenem Visier, dickem Rand, Ohrkapseln und Lampe
    a('kopf',E([0,1.75,-.01],[.435,.41,.41]),.02,C);a('kopf',E([0,1.69,.15],[.32,.285,.3]),.008,H);a('kopf',Ring([0,1.695,.25],.325,.047),.012,MET)
    a('kopf',K([.4,1.7,-.02],[.465,1.7,-.02],.125,.105),.012,D,1);a('kopf',E([0,1.65,.45],[.052,.047,.045]),.03,H)
    a('kopf',Q([0,2.1,-.02],[.065,.075,.27],.04),.03,D)
    a('kopf',K([.3,2.0,.1],[.3,2.02,.24],.07,.085),.012,MET)
    # Arme und Beine
    g=.2 if dick else .165
    a('armL',E([.345,1.17,0],[g,g*.92,g]),.015,C,1);a('armL',K([.26,1.09,0],[.465,.93,-.05],.085,.078),.03,G,1)
    a('uarmL',E([.468,.93,-.055],[.09,.09,.09]),.015,MET,1);a('uarmL',K([.51,.898,-.03],[.655,.79,.043],.1,.088),.012,C,1);hand(a,[.7,.755,.065],G,1.08)
    a('beinL',K([.165,.56,0],[.18,.24,0],.125,.112),.05,G,1);a('beinL',E([.185,.36,.085],[.09,.095,.07]),.012,C,1)
    a('fussL',K([.183,.25,0],[.183,.18,0],.125,.13),.015,D,1);a('fussL',E([.187,.125,.07],[.135,.105,.2]),.03,C,1);a('fussL',Q([.187,.035,.07],[.143,.034,.215],.03),.01,'#141b18',1)
    # Ausrüstung
    if name=='schuetze':
        a('handR',Q([-.725,.79,.27],[.062,.085,.25],.03),.008,G);a('handR',Q([-.725,.865,.2],[.035,.04,.15],.015),.008,D);a('handR',K([-.725,.8,.5],[-.725,.8,.86],.052,.052,.007,5),.01,MET);a('handR',K([-.725,.8,.86],[-.725,.8,.93],.07,.075),.008,D);a('handR',Q([-.725,.68,.33],[.035,.08,.05],.02),.01,LED)
        a('kopf',K([0,2.14,.12],[0,2.17,-.2],.055,.05),.03,D)
    if name=='techniker':
        a('handR',K([-.72,.66,.0],[-.735,.93,.42],.04,.04),.01,MET);a('handR',Q([-.737,1.0,.50],[.05,.07,.045],.02,[.98,0,0]),.02,MET)
        for y,z in((1.085,.47),(.985,.6)):a('handR',K([-.737,(y+.98)/2,(z+.52)/2],[-.737,y,z],.045,.035),.012,MET)
        a('kopf',Q([0,2.035,.235],[.215,.05,.05],.03),.012,LED)
        for x in(.105,-.105):a('kopf',K([x,2.04,.25],[x,2.075,.305],.085,.08),.006,MET);a('kopf',K([x,2.06,.28],[x,2.085,.322],.058,.056),.004,BIER)
        a('kopf',K([-.4,1.8,-.05],[-.43,2.3,-.12],.02,.014),.01,MET);a('kopf',E([-.43,2.32,-.122],[.035,.035,.035]),.006,D)
    if name=='sanitaeter':
        a('beinR',Q([-.345,.6,-.01],[.095,.14,.16],.035),.01,C);a('beinR',Q([-.36,.72,-.01],[.05,.03,.07],.02),.01,D)
        a('handR',K([-.725,.79,.05],[-.725,.79,.42],.065,.065),.008,'#bfe0dc');a('handR',K([-.725,.79,.42],[-.725,.79,.5],.04,.03),.01,MET);a('handR',K([-.725,.79,.5],[-.725,.79,.7],.013,.007),.006,MET);a('handR',K([-.725,.79,.03],[-.725,.79,-.12],.022,.022),.01,MET);a('handR',K([-.725,.79,-.12],[-.725,.79,-.14],.065,.065),.008,D)
    if name=='panzer':
        a('handL',Q([.79,.84,.27],[.31,.44,.035],.035),.01,C);a('handL',Q([.79,.84,.31],[.215,.33,.02],.02),.008,D);a('handL',E([.79,.84,.33],[.09,.09,.05]),.012,MET)
    f.teile=T;f.ab=[];f.rillen=[K([-.3,1.0,.27],[.3,1.0,.27],.008,.008)]+[K([s*.187+i*.06,.1,.27],[s*.187+i*.05,.2,.2],.008,.006) for s in(1,-1) for i in(-1,0,1)]
    linse=E([.3,2.025,.33],[.075,.075,.03])
    def farbe(q):
        x,y,z=q[...,0],q[...,1],q[...,2];ds=np.stack([p(q) for _,p,_,_ in T]);nr=ds.argmin(0);col=np.stack([hx(t[3]) for t in T])[nr];ist=lambda c:np.abs(col-hx(c)).sum(-1)<.01
        lack=ist(C);metall=ist(MET);haut=ist(H);rau=np.where(metall,.32,np.where(haut,.6,np.where(lack|ist(D),.38,.72))).astype(np.float32)
        kopf=y>1.36
        if name=='sanitaeter':
            for cx,cy,cz in((0,1.1,1),(-.35,.6,2)):
                u,w=(x-cx,y-cy) if cz==1 else (z+.01,y-cy);an=(z>.25)&(np.abs(x)<.14)&(y<1.2) if cz==1 else (x<-.4)&(y<.76)&(y>.44)
                m=np.minimum(np.maximum(np.abs(u)-.062,np.abs(w)-.02),np.maximum(np.abs(u)-.02,np.abs(w)-.062));col=mal(col,k_(m)*an,D)
        if name=='panzer':col=mal(col,k_(np.abs(np.hypot(x-.79,y-.84)-.15)-.018)*(z>.3)*(x>.5),C)
        if name in('techniker','schuetze'):   # Warnstreifen auf Schulter und Bauchplatte
            st=k_(np.abs(((x+y)*9)%1-.5)-.25,.03)*(ist(D))*(np.abs(y-.815)<.075);col=mal(col,st,BIER)
        innen=k_(np.hypot(x,(y-1.695))-.305,.006)*(z>.17)*(y<2.0)*~metall;col=mal(col,innen,H);rau=rau+(.6-rau)*innen;haut=haut|(innen>.5)
        wange=np.minimum(E([.2,1.6,.36],[.07,.045,.1])(q),E([-.2,1.6,.36],[.07,.045,.1])(q));col=mal(col,k_(wange,.03)*haut*.45,'#d8574a')
        col=mal(col,(z>.215)*(np.hypot(x-.3,y-2.02)<.07)*1.,'#fff4d2')
        kratz=np.clip(welle(q*np.array([1,2.6,1],np.float32),42,7)*3-1.75,0,1)*(lack|ist(D))*(1-kopf*.4);col=col+(hx('#aab7ae')-col)*(kratz*.6)[...,None];rau=rau+.2*kratz
        schmutz=1-.28*(1-sm(y,0,.45))*(.6+.4*welle(q,11,2));col=col*(schmutz*(1+.035*welle(q,20,3)))[...,None];return np.clip(col,0,1),np.clip(rau,0,1)
    f.farbe=farbe
    f.meta=dict(augen=dict(x=.138,y=1.72,z=.335,r=.122,dreh=.24,iris=r['iris'],lid=H),brauen=dict(c=r['braue'],y=.155),nase=None,mund=dict(c=[0,1.545],w=.235,h=.16),schulter=[.26,1.1,0],ellbogen=[.465,.93,-.05],hand=[.7,.755,.065],huefte=[.165,.56,0],fuss=[.185,.12,.05],schwanz=None,ding=False)
    return f
if __name__=='__main__':
    for n in sys.argv[1:] or ROLLEN:baue(marine(n),N=768,dreiecke=8000)
