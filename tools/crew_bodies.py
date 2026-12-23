"""The building crew of the site: three grown workers in helmet, waistcoat, work trousers and boots.
Bodies from CC0 MakeHuman, redrawn as clean rings so that knees and elbows bend well with few triangles.
Every part hangs on 16 bones; the page moves them. Needs portable Blender with MPFB and avatar_base.py
(~/portfolio-assets). Usage: blender -b -P tools/crew_bodies.py -- outdir   (writes crew.bin and pictures)
Part ids: 0 skin, 1 fixed colour, 2 helmet, 3 waistcoat, 4 trousers. 0, 2, 3 and 4 are multipliers."""
import sys,os,json; sys.path.insert(0,os.path.expanduser('~/portfolio-assets/scripts'))
from avatar_base import *
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
out=sys.argv[sys.argv.index('--')+1]; os.makedirs(out,exist_ok=True)
A3=lambda *x:np.array(x,float)
SKIN=A3(.40,.215,.130)
BOOT,SOLE,BELT,GLOVE,TAPE,PAD=A3(.075,.040,.021),A3(.018,.017,.017),A3(.115,.055,.026),A3(.035,.037,.040),A3(.74,.76,.76),A3(.022,.023,.026)
BONES=['pelvis','spine','chest','head','armL','foreL','handL','armR','foreR','handR','thighL','calfL','footL','thighR','calfR','footR']
IX={n:i for i,n in enumerate(BONES)}
HEAD=dict(pelvis='pelvis',spine='spine_01',chest='spine_03',head='neck_01',armL='upperarm_l',foreL='lowerarm_l',handL='hand_l',armR='upperarm_r',foreR='lowerarm_r',handR='hand_r',thighL='thigh_l',calfL='calf_l',footL='foot_l',thighR='thigh_r',calfR='calf_r',footR='foot_r')
WHO=[dict(name='broad',gender=1,age=.60,weight=.64,muscle=.74,tall=1.77,head=1.05,style=0,race=(.30,.45,.25),shirt=A3(.060,.080,.105)),
     dict(name='lean',gender=1,age=.52,weight=.42,muscle=.56,tall=1.83,head=1.05,style=1,race=(.34,.50,.16),shirt=A3(.30,.31,.31)),
     dict(name='woman',gender=0,age=.52,weight=.47,muscle=.55,tall=1.68,head=1.06,style=2,race=(.40,.46,.14),shirt=A3(.030,.045,.075))]
unit=lambda a:a/np.linalg.norm(a)
def turn(a,b):
    a,b=unit(a),unit(b); v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def about(x,a):
    x=unit(np.asarray(x,float)); K=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]]); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def human(s):
    macro=TargetService.get_default_macro_info_dict(); macro.update(gender=s['gender'],age=s['age'],muscle=s['muscle'],weight=s['weight'],height=.5,proportions=.75,cupsize=.35,firmness=.6); macro['race']=dict(zip(('asian','caucasian','african'),s['race']))
    b=HumanService.create_human(macro_detail_dict=macro)
    rig=HumanService.add_builtin_rig(b,'game_engine'); eyes=HumanService.add_mhclo_asset(f'{S}/eyes/high-poly/high-poly.mhclo',b,asset_type='Eyes',subdiv_levels=0,material_type='GAMEENGINE'); TargetService.bake_targets(b); bpy.context.view_layer.objects.active=b
    for m in list(b.modifiers):
        if m.type=='MASK' and m.vertex_group=='body':
            with bpy.context.temp_override(object=b,active_object=b): bpy.ops.object.modifier_apply(modifier=m.name)
        else: b.modifiers.remove(m)
    e=coords(eyes); C=[e[e[:,0]>0].mean(0),e[e[:,0]<0].mean(0)]; R=np.ptp(e[e[:,0]>0][:,2])/2; bpy.data.objects.remove(eyes)
    J={k.name:np.array(rig.matrix_world@k.head_local) for k in rig.data.bones}; par={k.name:(k.parent.name if k.parent else None) for k in rig.data.bones}
    # A head and eyes a touch larger than life, so that a face still reads from far away.
    piv=A3(0,J['head'][1],J['head'][2]); zn=J['neck_01'][2]
    def warp(a):
        a=np.asarray(a,float).copy()
        for c in C: d=a-c; r=np.sqrt((d[:,0]/1.12)**2+(d[:,2]*1.05)**2+(d[:,1]*.55)**2); a+=d*((1-smooth(R*.9,R*3.0,r))*.03)[:,None]
        return a+(a-piv)*((s['head']-1)*smooth(zn+.015,zn+.085,a[:,2]+.25*(a[:,1]-piv[1])))[:,None]
    v=warp(coords(b)); C=[warp(c[None])[0] for c in C]; R*=s['head']
    names=[g.name for g in b.vertex_groups]; order=list(J); at={n:i for i,n in enumerate(order)}; W=np.zeros((len(v),len(order)))
    for q in b.data.vertices:
        for g in q.groups:
            if names[g.group] in at: W[q.index,at[names[g.group]]]=g.weight
    W/=W.sum(1)[:,None].clip(1e-6); F=[tuple(p.vertices) for p in b.data.polygons]; bpy.data.objects.remove(b); bpy.data.objects.remove(rig)
    # A straight standing pose to build in: legs under the hips, arms thirty degrees out, fingers a little curled.
    world={}; sh={}
    def rw(n):
        if n in world: return world[n]
        side=1 if n.endswith('_l') else -1; q=n[:-2]; base=rw(par[n]) if par[n] else np.eye(3); r=base; e=n[-1]
        out_=A3(side*math.sin(math.radians(30)),0,-math.cos(math.radians(30)))
        if q=='thigh': r=turn(J['calf_'+e]-J[n],A3(0,0,-1))
        elif q=='calf': r=turn(J['foot_'+e]-J[n],A3(0,0,-1))
        elif q=='foot': r=np.eye(3)
        elif q=='upperarm': r=turn(J['lowerarm_'+e]-J[n],out_)
        elif q=='lowerarm': r=turn(J['hand_'+e]-J[n],out_)
        elif q=='hand':
            d=J['middle_01_'+e]-J[n]; r=turn(d,out_); th=r@(J['index_01_'+e]-J['pinky_01_'+e]); th=unit(th-out_*(th@out_)); want=A3(side*.22,-1,0); want=unit(want-out_*(want@out_)); r=about(out_,math.atan2(np.cross(th,want)@out_,th@want))@r
        elif any(q.startswith(k) for k in('index','middle','ring','pinky')) and e in 'lr': pd=A3(-side*1.,0,0); ax=unit(np.cross(out_,unit(pd-out_*(pd@out_)))); r=about(ax,math.radians(36 if '01' in q else 44))@base
        world[n]=r; return r
    T={}
    def tr(n):
        if n in T: return T[n]
        r=rw(n)
        if par[n]: pr,pt=tr(par[n]); p=pr@J[n]+pt
        else: p=J[n]
        T[n]=(r,p-r@J[n]); return T[n]
    o=np.zeros_like(v)
    for i,n in enumerate(order):
        r,t=tr(n); w=W[:,i]; k=w>0; o[k]+=w[k,None]*(v[k]@r.T+t)
    J2={n:tr(n)[0]@J[n]+tr(n)[1] for n in order}; r,t=tr('head'); C=[r@c+t for c in C]
    # Everybody gets their own height, helmet not counted.
    g=s['tall']/np.ptp(o[:,2]); return dict(v=o*g,f=F,J={n:p*g for n,p in J2.items()},W=W,at=at,C=[c*g for c in C],R=R*g)
def normals(v,f):
    n=np.zeros_like(v)
    for t in f: q=v[list(t)]; m=np.cross(q[1]-q[0],q[2]-q[0]); n[list(t)]+=m
    return n/(np.linalg.norm(n,axis=1)[:,None]+1e-12)
PART=dict(skin=0,cloth=1,hat=2,vest=3,trousers=4)
class Body:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.w=[];s.p=[];s.n=[];s.count={}
    def add(s,v,f,c,w,part='cloth',n=None,away=None,whole=True,label=''):
        v=np.asarray(v,float); b=len(s.v); c=np.asarray(c,float); w=np.asarray(w,float)
        # Faces look outwards: a mirrored piece is turned as a whole, a strip laid on a surface away from the point given.
        q=np.array([v[list(t)].mean(0) for t in f]); m=np.array([np.cross(v[t[1]]-v[t[0]],v[t[2]]-v[t[0]]) for t in f])
        if away is not None: f=[t if d@(x-away)>=0 else t[::-1] for t,d,x in zip(f,m,q)]
        elif whole and (m*(q-v.mean(0))).sum()<0: f=[t[::-1] for t in f]
        s.count[label]=s.count.get(label,0)+sum(len(t)-2 for t in f)
        if n is None: n=normals(v,f)
        s.v+=list(v); s.n+=list(n); s.f+=[tuple(b+i for i in t) for t in f]; s.c+=list(np.tile(c,(len(v),1)) if c.ndim==1 else c); s.w+=list(np.tile(w,(len(v),1)) if w.ndim==1 else w); s.p+=[PART[part]]*len(v)
def mix(**k):
    w=np.zeros(16)
    for n,x in k.items(): w[IX[n]]=x
    return w
def tube(rings,close0=False,close1=False):
    """Joins rings of equal length into quads, with a cap at either end if asked."""
    n=len(rings[0]); v=[p for r in rings for p in r]; f=[(b*n+i,b*n+(i+1)%n,(b+1)*n+(i+1)%n,(b+1)*n+i) for b in range(len(rings)-1) for i in range(n)]
    for do,b,flip in((close0,0,1),(close1,len(rings)-1,0)):
        if do: c=len(v); v.append(np.mean(rings[b],0)); f+=[((b*n+(i+1)%n,b*n+i,c) if flip else (b*n+i,b*n+(i+1)%n,c)) for i in range(n)]
    return np.array(v),f
def fist(v,f,count,voxel=.0075):
    """A hand with the fingers melted together, closed at the wrist and thinned to about `count` triangles."""
    e={}
    for t in f:
        for a,b in zip(t,t[1:]+t[:1]): e[(a,b)]=1
    rimv=[a for a,b in e if (b,a) not in e]; c=len(v); v=np.vstack([v,v[rimv].mean(0)]); f=list(f)+[(b,a,c) for a,b in e if (b,a) not in e]
    me=bpy.data.meshes.new('h'); me.from_pydata([tuple(x) for x in v],[],f); o=bpy.data.objects.new('h',me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=voxel; q=o.modifiers.new('s','SMOOTH'); q.iterations=2
    with bpy.context.temp_override(object=o,active_object=o): bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='s')
    a=coords(o); t=[tuple(x.vertices) for x in o.data.polygons]; bpy.data.objects.remove(o); return decimated(a,t,count/(2*len(t)))
def clipped(v,f,n,planes,off):
    """The part of a surface on the inner side of all planes (normal, distance), lifted by `off`: it lies on the cloth exactly."""
    pts={};V=[];M=[];F=[]
    for t in f:
        for tri in [(t[0],t[i],t[i+1]) for i in range(1,len(t)-1)]:
            poly=[np.concatenate([v[i],n[i]]) for i in tri]
            for pn,pd in planes:
                r=[]
                for a,b in zip(poly,poly[1:]+poly[:1]):
                    da,db=a[:3]@pn-pd,b[:3]@pn-pd
                    if da>=0: r.append(a)
                    if (da>=0)!=(db>=0): r.append(a+(b-a)*(da/(da-db)))
                poly=r
                if len(poly)<3: break
            if len(poly)<3: continue
            ix=[]
            for q in poly:
                key=tuple(np.round(q[:3]/.0006).astype(int))
                if key not in pts: m=unit(q[3:]); pts[key]=len(V); V.append(q[:3]+m*off); M.append(m)
                if pts[key] not in ix: ix.append(pts[key])
            if len(ix)>2: F.append(tuple(ix))
    return np.array(V),F,np.array(M)
def decimated(v,f,ratio,keep=None):
    me=bpy.data.meshes.new('d'); me.from_pydata([tuple(x) for x in v],[],f); o=bpy.data.objects.new('d',me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o; m=o.modifiers.new('d','DECIMATE'); m.ratio=ratio; m.use_collapse_triangulate=True
    if keep is not None:
        g=o.vertex_groups.new(name='k')
        for i,x in enumerate(keep): g.add([i],float(x),'REPLACE')
        m.vertex_group='k'
    with bpy.context.temp_override(object=o,active_object=o): bpy.ops.object.modifier_apply(modifier='d')
    a=coords(o); t=[tuple(p.vertices) for p in o.data.polygons]; bpy.data.objects.remove(o); return a,t
def build(s):
    H=human(s); v,f,J,W,at=H['v'],H['f'],H['J'],H['W'],H['at']; nh=normals(v,f); ez=H['C'][0][2]; R=H['R']; SHIRT=s['shirt']; WHITE=A3(1,1,1)
    tree=BVHTree.FromPolygons([Vector(x) for x in v],f); hb=W[:,[at['neck_01'],at['head']]].sum(1); slope=BVHTree.FromPolygons([Vector(x) for x in v],[t for t in f if all(hb[i]<.5 for i in t)]); P=Body(); k=J['neck_01'][2]/1.138
    hip=J['thigh_l']; sh=J['upperarm_l']; neck=J['neck_01']; floor=v[:,2].min()
    def hit(c,d,far): h=tree.ray_cast(Vector(c),Vector(d),far); return h[3] if h[0] else far
    def ring(c,ax,ref,n,far,off,least=None,grow=1.):
        """Skin outline around a point, seen from inside, pushed out by `off`."""
        u=unit(ref-ax*(ref@ax)); w=np.cross(ax,u); r=[]
        for i in range(n): a=2*math.pi*i/n; d=u*math.cos(a)+w*math.sin(a); r.append(min(hit(c,d,far),far))
        r=np.array(r); r=np.minimum(r,np.median(r)*1.6); r=(np.roll(r,1)+2*r+np.roll(r,-1))/4*grow+off
        if least is not None: r=np.maximum(r,least)
        return np.array([c+(u*math.cos(2*math.pi*i/n)+w*math.sin(2*math.pi*i/n))*r[i] for i in range(n)]),r
    # Trunk: rings around the spine.
    N=12
    def girth(z,off,blouse=0.):
        q=v[(np.abs(v[:,2]-z)<.02)&(np.abs(v[:,0])<.05*k)]; yc=(q[:,1].min()+q[:,1].max())/2 if len(q) else 0; c=A3(0,yc,z); g=[]
        for i in range(N):
            a=2*math.pi*(i+.5)/N; d=A3(math.sin(a),-math.cos(a),0); r=hit(c,d,.3*k); m=(sh[0]+.006*k)/max(1e-3,abs(d[0])); g.append(min(r,m))
        g=np.array(g); g=(np.roll(g,1)+3*g+np.roll(g,-1))/5+off+blouse; return np.array([c+A3(math.sin(2*math.pi*(i+.5)/N),-math.cos(2*math.pi*(i+.5)/N),0)*g[i] for i in range(N)])
    # Seat of the trousers and the belt.
    waist=hip[2]+.100*k; crotch=hip[2]-.045*k
    pel=[girth(waist+.004,.008),girth(hip[2]+.005*k,-.012)]; low=girth(crotch+.012*k,-.014); pel.append(low); bott=low.mean(0)+(low-low.mean(0))*A3(.66,.80,1); bott[:,2]=crotch-.030*k; pel.append(bott)
    a,t=tube(pel[::-1],True,False); w=np.array([mix(pelvis=1)]*len(a)); w[[i for i in range(len(a)) if a[i,2]>waist-.02]]=mix(pelvis=.75,spine=.25); P.add(a,t,WHITE,w,'trousers',label='seat')
    BW=mix(pelvis=.8,spine=.2); b0,b1=waist-.030*k,waist+.010*k
    a,t=tube([girth(b0,.012),girth(b0,.019),girth(b1,.019),girth(b1,.010)]); P.add(a,t,BELT,BW,label='belt')
    y=girth((b0+b1)/2,.0205)[[0,-1],1].mean(); m=(b0+b1)/2; a=np.array([[x*.020*k,y,m+z*.017*k] for x,z in((-1,-1),(1,-1),(1,1),(-1,1))]); P.add(a,[(0,1,2,3)],A3(.42,.40,.36),BW,away=A3(0,.05,m),label='belt')
    # A pouch on the right hip: open top, tapered, with a flap of lighter leather.
    an=math.radians(-68); d=A3(math.sin(an),-math.cos(an),0); sd_=A3(math.cos(an),math.sin(an),0); g=girth(b0,.016); c=g.mean(0); p0=c+d*max((x-c)@d for x in g); p0[2]=b1-.004*k
    def box(hw,h0,h1,d0,d1,tp): return np.array([p0+sd_*x*hw*(tp if z else 1)*k+d*(dd)*k+A3(0,0,-(h1 if z else h0)*k) for z in(0,1) for x,dd in((-1,d0),(1,d0),(1,d1*(.8 if z else 1)),(-1,d1*(.8 if z else 1)))])
    B6=[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]; PW=mix(pelvis=.8,thighR=.2)
    P.add(box(.040,.006,.105,-.012,.034,.88),B6,BELT*.92,PW,label='pouch'); P.add(box(.043,-.004,.036,-.010,.039,1.),B6,BELT*1.45,PW,label='pouch')
    # Waistcoat: the trunk itself, hanging a little free above the belt, with a dark inner hem.
    hem=waist-.004*k; zs=[hem,hem+.042*k,hem+.090*k]; zt=sh[2]; arm_=zt-.085*k; zs+=[(zs[-1]+arm_)/2,arm_,zt-.030*k,zt+.020*k]
    rs=[girth(z,o,b) for z,o,b in zip(zs,(.021,.016,.013,.013,.013,.013,.011),(.004*k,.001*k,0,0,0,0,0))]
    top=rs[-1]; cn=A3(0,neck[1]+.004,neck[2]); NA=[2*math.pi*(i+.5)/N for i in range(N)]
    nk=np.array([cn+A3(math.sin(q)*.062*k,-math.cos(q)*.062*k,(-.006-.018*math.cos(q))*k) for q in NA])
    for q in(.30,.68):
        g=top*(1-q)+nk*q
        for i in range(N):
            h=slope.ray_cast(Vector(A3(g[i,0],g[i,1],g[i,2]+.09*k)),Vector((0,0,-1)),.13*k)
            if h[0]: g[i,2]=max(g[i,2],h[0][2]+.012)
        rs.append(g)
    rs.append(nk); inner=rs[0].mean(0)+(rs[0]-rs[0].mean(0))*A3(.86,.86,1); a,t=tube([inner]+rs)
    def trunkW(z):
        e=float(smooth(waist,zs[3],z)); e2=float(smooth(zs[2],zs[4],z)); w=mix(pelvis=max(0,.35*(1-e*2)),spine=1-e2,chest=e2+1e-6); return w/w.sum()
    TW=lambda a:np.array([trunkW(x[2]) for x in a]); c=np.tile(WHITE,(len(a),1)); c[:N]*=.25; P.add(a,t,c,TW(a),'vest',label='vest')
    cv,ct,cm=np.array(a),t[N:],normals(a,t[N:]); cm*=1 if (cm*(cv-cv.mean(0))).sum()>0 else -1; mid=A3(0,rs[4].mean(0)[1],0)
    # Bright tape: two bands around, two over the shoulders.
    def around(z,off):
        for r0,r1 in zip(rs,rs[1:]):
            if r0[0,2]<=z<=r1[0,2]: q=(z-r0[0,2])/(r1[0,2]-r0[0,2]); g=r0*(1-q)+r1*q; m=g.mean(0); u=(g-m)*A3(1,1,0); return g+u/np.linalg.norm(u,axis=1)[:,None]*off
    lo,hi=hem+.056*k,arm_-.022*k; tw=.0165*k
    for z in(lo,hi):
        g=[around(q,.0050) for q in[z-tw]+[r[0,2] for r in rs[:7] if z-tw+.002<r[0,2]<z+tw-.002]+[z+tw]]; a,t=tube(g); P.add(a,t,TAPE,TW(a),label='tape')
    XS=min(.086*k,.60*np.abs(around(lo,0)[:,0]).max())
    for sd in(1,-1):
        X=sd*XS; a,t,m=clipped(cv,ct,cm,[(A3(1,0,0),X-tw),(A3(-1,0,0),-X-tw),(A3(0,0,1),lo)],.0032); P.add(a,t,TAPE,TW(a),n=m,away=mid+A3(0,0,zt-.12*k),label='tape')
    # The shirt in the opening of the waistcoat, the zip below it, and the shirt's neckband.
    front=(A3(0,-1,0),-mid[1]); zv,zn=zt-.120*k,neck[2]; m_=.046*k/(zn-zv)
    for pl,cl,of in(([front,(A3(-1,0,m_),m_*zv),(A3(1,0,m_),m_*zv)],SHIRT,.0024),([front,(A3(1,0,0),-.0042*k),(A3(-1,0,0),-.0042*k),(A3(0,0,-1),-zv)],PAD,.0060)):
        a,t,m=clipped(cv,ct,cm,pl,of); P.add(a,t,cl,TW(a),n=m,away=mid+A3(0,.02,zt-.12*k),label='shirt')
    NK=[min(.056*k,hit(cn+A3(0,0,.010*k),A3(math.sin(q),-math.cos(q),0),.056*k)) for q in NA]; cr=[np.array([cn+A3(math.sin(q)*(w_*.063*k+(1-w_)*(r_+gap)),-math.cos(q)*(w_*.063*k+(1-w_)*(r_+gap)),(dz-.016*math.cos(q))*k) for q,r_ in zip(NA,NK)]) for w_,gap,dz in((1,0,-.012),(.45,.008,.010),(0,-.003,.013))]
    a,t=tube(cr); P.add(a,t,SHIRT*1.1,mix(chest=.9,head=.1),label='shirt')
    for sd,e in((1,'L'),(-1,'R')):
        arm,fore,hand,thigh,calf,foot=[q+e for q in('arm','fore','hand','thigh','calf','foot')]; e_='_l' if sd>0 else '_r'
        S0,E0,W0=[J[n+e_] for n in('upperarm','lowerarm','hand')]; ax=unit(E0-S0); L=np.linalg.norm(E0-S0); L2=np.linalg.norm(W0-E0); ref=A3(0,-1,0)
        # Sleeve: starts inside the waistcoat, ends in a loose hem with a dark inside.
        g,last=ring(S0+ax*L*.02,ax,ref,7,.056*k,.004*k); c0=S0+ax*L*.02; rr=[S0+A3(-sd*.050*k,0,-.016*k)+(g-c0)*.55,S0+A3(-sd*.006*k,0,-.004*k)+(g-c0)*.88]; ww=[mix(**{arm:.05,'chest':.95})]*7+[mix(**{arm:.50,'chest':.50})]*7
        for t_,off,far,wa in((.20,.009,.060,.92),(.70,.012,.062,1)): g,last=ring(S0+ax*L*t_,ax,ref,7,far*k,off*k,last*.94); rr.append(g); ww+=[mix(**{arm:wa,'chest':1-wa})]*7
        c_=S0+ax*L*.68; rr.append(c_+(rr[-1]-(S0+ax*L*.70))*.80); ww+=[mix(**{arm:1})]*7; a,t=tube(rr); c=np.tile(SHIRT,(len(a),1)); c[21:28]*=.90; c[28:]*=.40; P.add(a,t,c,ww,label='sleeves')
        # Arm to the wrist.
        rr=[];ww=[]
        for p,off,wa in((S0+ax*L*.60,0,1),(E0-ax*.036*k,0,.93),(E0,0,.48),(E0+ax*.036*k,0,.05),(E0+ax*L2*.48,0,0),(W0-ax*.040*k,0,0)): g,_=ring(p,ax,ref,6,.055*k,off); rr.append(g); ww+=[mix(**{arm:wa,fore:1-wa})]*6
        a,t=tube(rr); P.add(a,t,WHITE,ww,'skin',label='arms')
        # Glove: a cuff, then the hand thinned from the full one and padded.
        rr=[];ww=[]
        for p,off,wa in((W0-ax*.052*k,.0045,0),(W0-ax*.050*k,.0085,0),(W0-ax*.014*k,.0045,.25),(W0+ax*.024*k,.001,1)): g,_=ring(p,ax,ref,6,.050*k,off); rr.append(g); ww+=[mix(**{fore:1-wa,hand:wa+1e-6})]*6
        a,t=tube(rr); P.add(a,t,GLOVE*1.5,ww,label='gloves')
        own=[i for n,i in at.items() if n.endswith(e_) and any(n.startswith(q) for q in('hand','index','middle','ring','pinky','thumb'))]; hw=W[:,own].sum(1); hf=[t for t in f if all(hw[i]>.25 for i in t)]; vs=np.unique([i for t in hf for i in t]); mp=-np.ones(len(v),int); mp[vs]=np.arange(len(vs)); hv,ht=fist(v[vs]+nh[vs]*.0030,[tuple(int(mp[i]) for i in t) for t in hf],56); P.add(hv,ht,GLOVE,mix(**{hand:1}),n=normals(hv,ht),whole=False,label='gloves')
        # Trouser leg, straight cut, breaking a little over the boot.
        h0,k0,a0=J['thigh'+e_],J['calf'+e_],J['foot'+e_]; dn=A3(0,0,-1); M=9; rr=[];ww=[];last=None
        up=[(hip[2]+.066*k,.10,.009),(hip[2]+.012*k,.50,.014),(hip[2]-.055*k,.93,.013),((hip[2]-.055*k+k0[2]+.075*k)/2,1,.012),(k0[2]+.062*k,.96,.012),(k0[2]+.020*k,.74,.012),(k0[2]-.022*k,.24,.011),(k0[2]-.075*k,0,.012)]
        for z,wa,off in up:
            q=v[(np.abs(v[:,2]-z)<.016)&(v[:,0]*sd>.002)&(np.abs(v[:,0])<.2*k)]
            if z<k0[2]+.1*k: q=v[(np.abs(v[:,2]-z)<.012)&(v[:,0]*sd>.01)&(np.abs(v[:,0])<.2*k)]
            c_=A3((q[:,0].min()+q[:,0].max())/2,(q[:,1].min()+q[:,1].max())/2,z)
            if z>crotch-.02*k:
                u0,w0=A3(0,-1,0),A3(-1,0,0); r_=[]
                for i in range(M): d=u0*math.cos(2*math.pi*i/M)+w0*math.sin(2*math.pi*i/M); h=hit(c_,d,.13*k); r_.append(min(h,(abs(c_[0])-.002)/max(1e-3,-d[0]*sd)) if d[0]*sd<0 else h)
                last=np.array(r_)+off*k; g=np.array([c_+(u0*math.cos(2*math.pi*i/M)+w0*math.sin(2*math.pi*i/M))*last[i] for i in range(M)])
            else: g,last=ring(c_,dn,ref,M,.095*k,off*k,None if last is None else last*(.93 if z>k0[2]+.05*k else .975))
            g[:,0]=np.where(g[:,0]*sd<.003,.003*sd,g[:,0]); rr.append(g); ww+=[mix(**{thigh:wa,**({'pelvis':1-wa} if z>k0[2]+.2*k else {calf:1-wa})})]*M
        kn=[np.array(x) for x in rr[4:8]]; ce=A3(c_[0],c_[1],0); br=(rr[-1]-c_)*A3(1,1,0)
        an_=A3(a0[0],a0[1]-.004*k,0)
        for z,gr,mx,fw in((floor+.200*k,.93,.55,0),(floor+.120*k,.88,.9,.002),(floor+.088*k,.96,1,.012),(floor+.048*k,.97,1,.010)): m=ce*(1-mx)+an_*mx; rr.append(m+A3(0,-fw*k,z)+br*gr); ww+=[mix(**{calf:1})]*M
        rr.append(m+A3(0,-.010*k,floor+.060*k)+br*.80); ww+=[mix(**{calf:1})]*M; a,t=tube(rr); c=np.tile(WHITE,(len(a),1)); c[-4*M:-3*M]*=.90; c[-2*M:-M]*=.82; c[-M:]*=.30; P.add(a,t,c,ww,'trousers',label='legs')
        # Knee pad.
        a=[];ww=[]
        for r_,wa in((kn[0]*.45+kn[1]*.55,.84),(kn[1],.74),(kn[2],.24),(kn[2]*.5+kn[3]*.5,.12)):
            m=r_.mean(0)
            for i in(8,0,1): a.append(m+(r_[i]-m)*(1.17 if i==0 and .2<wa<.8 else 1.07)); ww.append(mix(**{thigh:wa,calf:1-wa}))
        P.add(a,[(b*3+i,b*3+i+1,b*3+i+4,b*3+i+3) for b in range(3) for i in range(2)],PAD,ww,away=k0,label='pads')
        # Work boot: thick sole, round toe.
        q=v[(v[:,2]<floor+.03*k)&(v[:,0]*sd>0)]; yb,yf=q[:,1].max()+.008*k,q[:,1].min()-.012*k; cx=a0[0]; rr=[]
        for t_,w_,h_ in((0,.024,.070),(.12,.035,.094),(.36,.038,.094),(.58,.042,.068),(.86,.042,.056),(1,.022,.034)):
            y=yb+(yf-yb)*t_; h_*=k; w_*=k; x0=cx+sd*.005*k*math.sin(t_*3); s_=.017*k; rr.append(np.array([[x0+w_,y,floor],[x0+w_*1.02,y,floor+s_],[x0+w_*.98,y,floor+h_*.52],[x0+w_*.56,y,floor+h_*.93],[x0-w_*.56,y,floor+h_*.93],[x0-w_*.98,y,floor+h_*.52],[x0-w_*1.02,y,floor+s_],[x0-w_,y,floor]]))
        a,t=tube(rr,True,True); c=np.tile(BOOT,(len(a),1)); c[[i for i in range(len(a)-2) if i%8 in(0,1,6,7)]]=SOLE; P.add(a,t,c,mix(**{foot:1}),label='boots')
    # Helmet: an ellipsoid that clears the head everywhere, set level with the brow and lower behind.
    HD=mix(head=1); skull=v[(hb>.9)]; bh=v[(hb>.9)&(v[:,2]>ez+.045)]; tp=skull[:,2].max(); y0,y1=bh[:,1].min(),bh[:,1].max(); hc=A3(0,(y0+y1)/2,0); hx,hy=np.abs(bh[:,0]).max()+.016,(y1-y0)/2+.017; zb=ez+.040; tilt=-.13
    rim=lambda y:zb+tilt*(y-hc[1]); HT=tp+.026
    def shellpt(a_,u,grow=0.):
        """Azimuth from the face, u from the edge (0) to the crown (1)."""
        r_=(1-u**2.5)**.5; x,y=math.sin(a_)*(hx+grow)*r_,-math.cos(a_)*(hy+grow)*r_; zr=rim(hc[1]+y); return A3(x,hc[1]+y,zr+(HT+grow-zr)*u)
    Q=14; us=(0,.28,.55,.80); rr=[np.array([shellpt(2*math.pi*i/Q,u) for i in range(Q)]) for u in us]; a,t=tube(rr,False,False); a=list(a); c_=len(a); a.append(A3(0,hc[1],HT)); t+=[((len(us)-1)*Q+i,(len(us)-1)*Q+(i+1)%Q,c_) for i in range(Q)]; dome=BVHTree.FromPolygons([Vector(x) for x in a],t); P.add(a,t,WHITE,HD,'hat',label='hat')
    # Brim: a gutter all round, a peak in front; the underside runs in to the head and closes the gap.
    def edge(i,out_,dz): a_=2*math.pi*i/Q; fr=max(0,math.cos(a_))**1.6; p=shellpt(a_,0); n=unit(A3(math.sin(a_)/hx,-math.cos(a_)/hy,0)); g=(.009+.040*fr)*out_; return p+n*g+A3(0,0,dz-.012*fr*out_)
    top_,lip=[np.array([edge(i,o_,dz) for i in range(Q)]) for o_,dz in((-.05,.001),(1,-.002))]; ins=np.array([hc+(p-hc)*A3(.86,.86,0)+A3(0,0,p[2]-.003) for p in rr[0]])
    a,t=tube([ins,lip,top_]); c=np.tile(WHITE,(len(a),1)); c[:Q]*=.45; P.add(a,t,c,HD,'hat',label='hat')
    # Ridge along the crown and a shorter one on each side.
    for x_,wd,u0,u1,up_,n_ in((0,.014,.52,.52,.0070,8),(.040,.008,.66,.66,.0050,4),(-.040,.008,.66,.66,.0050,4)):
        L_=[]
        for i in range(n_):
            q=-1+2*i/(n_-1); ym=hy*(1-(u0 if q<0 else u1)**2.5)**.5*(1-(abs(x_)/hx)**2)**.5*.97; y=hc[1]+q*ym
            hgt=up_*(1-abs(q)**4)-.0012; dz=lambda x:(lambda h:h[0][2] if h[0] else dz(x_))(dome.ray_cast(Vector((x,y,HT+.2)),Vector((0,0,-1)))); L_+=[A3(x_-wd,y,dz(x_-wd)-.0015),A3(x_-wd*.55,y,dz(x_)+hgt),A3(x_+wd*.55,y,dz(x_)+hgt),A3(x_+wd,y,dz(x_+wd)-.0015)]
        P.add(L_,[(4*i+j,4*i+j+1,4*i+j+5,4*i+j+4) for i in range(n_-1) for j in range(3)],WHITE,HD,'hat',away=A3(0,hc[1],ez),label='hat')
    # Head: only what can be seen below the helmet, thinned, with the smooth light of the full one.
    hw=W[:,[at['neck_01'],at['head']]].sum(1); fc=np.array([v[list(t)].mean(0) for t in f]); e0=A3(0,(v[hw>.9][:,1].min()+v[hw>.9][:,1].max())/2,ez+.012); sty=s['style']
    fan=[unit(A3(math.cos(a)*math.cos(b),math.sin(a)*math.cos(b),math.sin(b))) for a in np.linspace(0,6.283,9)[:-1] for b in(-.5,.1,.7)]; hf=[]
    for q,t in enumerate(f):
        if not(all(hw[i]>.35 for i in t) and fc[q][2]>neck[2]-.055*k): continue
        if fc[q][2]>rim(fc[q][1])+.022 or fc[q][2]<neck[2]-.012*k: continue
        if fc[q][2]<neck[2]+.040*k and (abs(fc[q][0])>.058*k or fc[q][1]-cn[1]>.060*k): continue
        n_=unit(nh[list(t)].mean(0)); p=Vector(fc[q]+n_*.0015)
        if fc[q][2]>neck[2]+.05 and all(tree.ray_cast(p,Vector(d),.3)[0] for d in fan if d@n_>.15): continue
        hf.append(t)
    def fy(x,z): h=tree.ray_cast(Vector((x,-.6,z)),Vector((0,1,0))); return h[0][1] if h[0] else 9.
    # The line between the lips is the deepest crease below the nose.
    zz=np.arange(ez-.092*k/1.3,ez-.050*k/1.3,.0006); yy=np.array([(fy(.004,z)+fy(-.004,z))/2 for z in zz]); K=11; dip=np.array([yy[i]-(yy[max(0,i-K):i+K+1].min()) if K<=i<len(yy)-K else -9 for i in range(len(yy))]); near=np.array([min(yy[i]-yy[i-K:i].min(),yy[i]-yy[i+1:i+K+1].min()) if K<=i<len(yy)-K else -9 for i in range(len(yy))]); mz=zz[near.argmax()]; print('> mouth below eyes',round(ez-mz,4),'eye radius',round(R,4),'crease',round(near.max(),4))
    fs=lambda x,z:min(fy(x,z+q) for q in(-.0050,-.0025,0,.0025,.0050))
    vs=np.unique([i for t in hf for i in t]); mp=-np.ones(len(v),int); mp[vs]=np.arange(len(vs)); r=v[vs].copy(); lips=lambda a:(np.abs(a[:,0])<.036)&(np.abs(a[:,2]-mz)<.012)&(a[:,1]<e0[1])
    for q in np.where(lips(r))[0]: r[q,1]=min(r[q,1],fs(r[q,0],r[q,2])+.0006)
    face=np.exp(-((r[:,0]/(R*4.6))**2+((r[:,2]-ez+R*2.2)/(R*5))**2))*(r[:,1]<H['C'][0][1]+R*2.4); hv,ht=decimated(r,[tuple(mp[i] for i in t) for t in hf],376/(2*len(hf)),1-np.maximum(.72*face,.45*(np.abs(r[:,0])>np.abs(r[:,0]).max()*.86)))
    hn=[]
    for x,near_ in zip(hv,lips(hv)):
        if near_: x=x-A3(0,.005,0)
        t=f[tree.find_nearest(Vector(x))[2]]; d=np.array([1/(np.linalg.norm(v[i]-x)+1e-4) for i in t]); hn.append(unit((nh[list(t)]*d[:,None]).sum(0)))
    # Points that landed in an eye socket or a nostril took the light of its inside: turn them back to the front.
    for i,x in enumerate(hv):
        if x[1]<e0[1]-.035 and abs(x[0])<R*3.4 and hn[i][1]>-.45: hn[i]=unit(A3(hn[i][0]*.5,-1,hn[i][2]*.3))
    c=np.ones((len(hv),3)); ear=np.abs(hv[:,0])>np.abs(hv[:,0]).max()*.90; c[ear]*=A3(1.05,.88,.82); ck=np.exp(-(((np.abs(hv[:,0])-R*3.0)/(R*1.8))**2+((hv[:,2]-ez+R*2.8)/(R*1.6))**2))*(hv[:,1]<e0[1]); c*=1+ck[:,None]*A3(.05,-.06,-.08)
    if s['gender']: jaw=smooth(.012,-.010,hv[:,2]-mz)*smooth(neck[2]+.045*k,neck[2]+.075*k,hv[:,2])*(hv[:,1]<e0[1]+.012); c*=1-jaw[:,None]*A3(.30,.25,.20)
    sock_=np.zeros(len(hv))
    for q in H['C']: sock_=np.maximum(sock_,1-smooth(R*.9,R*1.75,np.linalg.norm((hv-q)*A3(.85,.6,1),axis=1)))
    c*=(1-.16*sock_)[:,None]
    nb=smooth(neck[2]+.005,neck[2]+.050*k,hv[:,2]); w=np.array([mix(head=x,chest=1-x) for x in nb]); P.add(hv,ht,c,w,'skin',np.array(hn),whole=False,label='head')
    def on(x,z,off): return A3(x,min(fs(x,z) if abs(z-mz)<.012 else fy(x,z),e0[1])-off,z)
    INK=A3(.012,.010,.010)
    for c0 in H['C']:
        sx=np.sign(c0[0]); E=[];Ec=[]; n=6
        for dg,col in((0,INK*.6),(19,A3(.026,.012,.007)),(29,A3(.040,.018,.010)),(30,A3(.60,.57,.53)),(66,A3(.46,.41,.37))):
            for a_ in range(n): t=math.radians(dg); u=2*math.pi*a_/n; E.append(c0+R*1.035*A3(math.sin(t)*math.cos(u)*1.03,-math.cos(t),math.sin(t)*math.sin(u))); Ec.append(col*(.50 if math.sin(u)>.5 and dg>27 else 1))
        E=E[n-1:]; Ec=Ec[n-1:]; Ef=[(0,1+(b+1)%n,1+b) for b in range(n)]+[(1+a*n+b,1+a*n+(b+1)%n,1+(a+1)*n+(b+1)%n,1+(a+1)*n+b) for a in range(3) for b in range(n)]; nn=[unit(np.array(x)-c0) for x in E]; P.add(E,Ef,np.array(Ec),HD,'cloth',np.array(nn),away=c0,label='eyes')
        # Lids above and below, a lash line along the upper one, and a brow.
        for up,edge_,end,dk in((1,13,74,.82),(0,-24,-70,.88)):
            L_=[];Lc=[]; nq=6
            for w_ in(0,.45,1):
                for i in range(nq):
                    o_=i/(nq-1)*2-1; az=math.radians(76*o_); ed=edge_-(11 if up else -9)*o_*o_+3.0*o_*sx; e_=math.radians(ed+(end-ed)*w_); L_.append(c0+R*(1.075-.015*(w_==0))*A3(math.sin(az)*math.cos(e_),-math.cos(az)*math.cos(e_),math.sin(e_))); Lc.append(WHITE*(dk if w_<1 else 1))
            P.add(L_,[(b*nq+i,b*nq+i+1,(b+1)*nq+i+1,(b+1)*nq+i) for b in range(2) for i in range(nq-1)],np.array(Lc),HD,'skin',np.array([unit(x-c0) for x in L_]),away=c0,label='eyes')
            if up: E_=[]; [E_.extend([p-A3(0,.0010,R*.03),p-A3(0,.0010,-R*(.13 if 0<i<nq-1 else .05))]) for i,p in enumerate(L_[:nq])]; P.add(E_,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(nq-1)],INK*1.4,HD,away=c0,label='eyes')
        B_=[]; th_=.24 if s['gender'] else .14
        for i in range(6): t=i/5; x=c0[0]+sx*R*(-1.05+2.55*t); z=ez+R*(1.50+.34*math.sin(t*2.7)-.36*t); h_=R*th_*(1-.6*t)*(.65+.35*min(1,t*4)); B_+=[on(x,z-h_,.0018),on(x,z+h_,.0018)]
        P.add(B_,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(5)],INK*1.5,HD,away=e0,label='brow')
    mw=.0245 if s['gender'] else .0225
    for h0,off,co in((.0062,.0010,(A3(.80,.56,.52) if s['gender'] else A3(.88,.46,.44))*SKIN),(.0011,.0022,A3(.10,.034,.028))):
        B_=[]
        for i in range(7): t=i/6*2-1; z=mz+.0012*t*t; h_=h0*math.sqrt(max(0,1-t*t))+.0003; B_+=[on(t*mw,z-h_,off),on(t*mw,z+h_*.8,off)]
        P.add(B_,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(6)],co,HD,away=e0+A3(0,.05,0),label='mouth')
    # Hair: only the short sides and back that show below the helmet.
    NL,NE=16,3; g=[];gc=[]; lift=(.0065,.0075,.0085)[sty]
    for j in range(NE):
        for i in range(NL):
            p_=-180+360*i/NL; a_=math.radians(p_); l=float(hairline(p_))+(3,0,-3)[sty]; l=max(l,12.) if 50<abs(p_)<122 else l; dr=lambda e:A3(math.sin(a_)*math.cos(e),-math.cos(a_)*math.cos(e),math.sin(e))
            def skin_(e): h=tree.ray_cast(Vector(e0+dr(e)*.4),Vector(-dr(e)),.5); return np.array(h[0]) if h[0] else e0+dr(e)*.09
            # Climb until well inside the helmet.
            hi_=l
            while hi_<70 and skin_(math.radians(hi_))[2]<rim(skin_(math.radians(hi_))[1])+.016: hi_+=2
            e=math.radians(l+(max(hi_,l+1)-l)*j/(NE-1)); g.append(skin_(e)+dr(e)*(lift if j else .0008)); gc.append(A3(.0155,.0130,.0125)*(.8+.35*((i*7+j*3)%5)/4)*(.7 if j==0 else 1))
    P.add(g,[(b*NL+i,b*NL+(i+1)%NL,(b+1)*NL+(i+1)%NL,(b+1)*NL+i) for b in range(NE-1) for i in range(NL)],np.array(gc),HD,'cloth',away=e0,label='hair')
    if sty==2:
        # A low bun, tied under the back of the helmet.
        zc=ez-.026*k/1.3; yk=skull[np.abs(skull[:,2]-zc)<.012][:,1].max(); bc=A3(0,yk+.014,zc); rr=[np.array([bc+A3(math.cos(2*math.pi*i/7)*.030*math.sin(q),-math.cos(q)*.022,math.sin(2*math.pi*i/7)*.027*math.sin(q)) for i in range(7)]) for q in(.7,1.6,2.45)]; a,t=tube(rr,False,True); c=np.tile(A3(.0155,.0130,.0125),(len(a),1)); c[::2]*=1.5; P.add(a,t,c,HD,label='hair')
    return P,J,floor,k,H
def baked(P,J,floor):
    """Triangles, light that gathers in folds, three bones to a point."""
    v=np.array(P.v); f=[]
    for t in P.f: f+=[(t[0],t[i],t[i+1]) for i in range(1,len(t)-1)]
    v[:,2]-=floor; n=np.array(P.n); part=np.array(P.p); T=BVHTree.FromPolygons([Vector(x) for x in v],[t for t in f ]); ao=np.ones(len(v)); ga=math.pi*(3-5**.5)
    for q in range(len(v)):
        nm=Vector(n[q]).normalized(); t=nm.orthogonal().normalized(); b=nm.cross(t); hit=0
        for j in range(24): zz=math.sqrt(1-(j+.5)/24); rr=math.sqrt(1-zz*zz); h=T.ray_cast(Vector(v[q])+nm*.007,t*(rr*math.cos(j*ga))+b*(rr*math.sin(j*ga))+nm*zz,.22); hit+=(1-h[3]/.22) if h[0] else 0
        ao[q]=1-hit/24
    low=np.where(part==0,.66,.40); col=np.array(P.c)*(low+(1-low)*ao)[:,None]; w=np.array(P.w); ix=np.argsort(-w,1)[:,:3]; ww=np.take_along_axis(w,ix,1); ww/=ww.sum(1)[:,None]
    j=[(J[HEAD[b]]-A3(0,0,floor)) for b in BONES]; return v,n,col,part,ix,ww,np.array(f),j
made=[]
for s in WHO:
    P,J,floor,k,H=build(s); B=baked(P,J,floor); made.append((s,B)); print('>',P.count); print('>',s['name'],'points',len(B[0]),'triangles',len(B[6]),'height',round(B[0][:,2].max(),3))
# crew.bin: a JSON head, then for each person positions, normals, colours with part, bones, weights, corners. y up, facing +z.
yup=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1); head=dict(bones=BONES,size=2.0,boys=[]); blob=b''
def put(a):
    global blob
    b=a.tobytes(); blob+=b+b'\0'*(-len(b)%4)
enc=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
for s,(v,n,col,part,ix,ww,f,j) in made:
    head['boys'].append(dict(name=s['name'],points=len(v),corners=len(f)*3,tall=round(float(v[:,2].max()),4),joints=[[round(float(x),4) for x in(q[0],q[2],-q[1])] for q in j]))
    put((yup(v)/2*32767).round().astype(np.int16)); put(np.concatenate([(yup(n)*127).round().astype(np.int8),part[:,None].astype(np.int8)],1)); put(np.concatenate([(enc(np.clip(col,0,1))*255).round().astype(np.uint8)],1)); 
    w8=(ww*255).round().astype(int); w8[:,0]=255-w8[:,1]-w8[:,2]; put(ix.astype(np.uint8)); put(w8.astype(np.uint8)); put(f.astype(np.uint16))
h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); open(out+'/crew.bin','wb').write(np.uint32(len(h)).tobytes()+h+blob); print('> file',os.path.getsize(out+'/crew.bin'))
# A look at them.
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.color_type='VERTEX'; sc.display.shading.light='STUDIO'; sc.view_settings.view_transform='Standard'; w_=bpy.data.worlds.new('w'); sc.world=w_; sc.display.shading.background_type='VIEWPORT'; sc.display.shading.background_color=(.62,.70,.76); sc.display.shading.show_backface_culling=True
VEST,HAT,TROUSERS=[A3(.80,.17,.030),A3(.70,.16,.035),A3(.62,.20,.05)],[A3(.86,.42,.03),A3(.86,.86,.84),A3(.86,.42,.03)],[A3(.050,.062,.080),A3(.085,.080,.070),A3(.050,.062,.080)]
for i,(s,(v,n,col,part,ix,ww,f,j)) in enumerate(made):
    for q,rz in enumerate((0,math.pi*.78,math.pi*.5)):
        o=shell(s['name']+str(q),v,[tuple(t) for t in f]); c=col.copy()
        for p_,m_ in((0,SKIN),(2,HAT[i]),(3,VEST[i]),(4,TROUSERS[i])): c[part==p_]*=m_
        at_=o.data.attributes.new('tone','FLOAT_COLOR','POINT'); at_.data.foreach_set('color',np.concatenate([c,np.ones((len(c),1))],1).astype(np.float32).ravel()); o.data.color_attributes.active_color_name='tone'; o.data.normals_split_custom_set_from_vertices([tuple(x) for x in n]); o.location.x=(i*3+q-4)*1.0; o.rotation_euler.z=rz
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'
shots=[('all',0,.95,9.1,1900,430,0)]+[(s['name'],i*3-3.,.95,3.1,1500,1000,0) for i,s in enumerate(WHO)]+[(s['name']+'_face',i*3-3.5,s['tall']-.10,1.5,1500,480,0) for i,s in enumerate(WHO)]+[(s['name']+'_low',i*3-3.5,s['tall']-.08,1.5,1500,480,-.45) for i,s in enumerate(WHO)]
for n,x,z,sz,rx,ry,tl in shots: cam.data.ortho_scale=sz; cam.location=(x,-6*math.cos(tl),z+6*math.sin(tl)); cam.rotation_euler=(math.pi/2-tl,0,0); sc.render.resolution_x,sc.render.resolution_y=rx,ry; sc.render.filepath=f'{out}/{n}.png'; bpy.ops.render.render(write_still=True)
