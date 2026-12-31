# Dựng cụm lá 3D trong Blender (Cycles) rồi chụp thành ảnh trong suốt cho game.
# Chạy: python3 leaves.py <tên cụm> <thư mục ra>      (cần: pip install bpy)
import bpy, sys, random, math
from mathutils import Vector, Matrix, Euler
kind,out=sys.argv[1],sys.argv[2]; random.seed({'bush':1,'fern':2,'vine':3,'broad':4,'grass':5,'flower':6}[kind])
R=random.uniform; pi=math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine='CYCLES'; S.cycles.samples=48; S.cycles.use_denoising=False; S.render.threads_mode='FIXED'; S.render.threads=2
S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=512; S.view_settings.view_transform='Standard'
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True
bg=W.node_tree.nodes.get('Background') or W.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=.75
if not any(n.type=='OUTPUT_WORLD' for n in W.node_tree.nodes): o=W.node_tree.nodes.new('ShaderNodeOutputWorld'); W.node_tree.links.new(bg.outputs[0],o.inputs[0])
def mat(name,hexs,trans=.35):
    m=bpy.data.materials.new(name); m.use_nodes=True; T=m.node_tree; T.nodes.clear()
    c=[int(hexs[i:i+2],16)/255 for i in(0,2,4)]; c=[x/12.92 if x<.04045 else((x+.055)/1.055)**2.4 for x in c]+[1]
    o=T.nodes.new('ShaderNodeOutputMaterial'); mx=T.nodes.new('ShaderNodeMixShader'); d=T.nodes.new('ShaderNodeBsdfDiffuse'); t=T.nodes.new('ShaderNodeBsdfTranslucent')
    d.inputs[0].default_value=c; t.inputs[0].default_value=[min(1,c[0]*1.5),min(1,c[1]*1.35),c[2]*.7,1]; mx.inputs[0].default_value=trans
    T.links.new(d.outputs[0],mx.inputs[1]); T.links.new(t.outputs[0],mx.inputs[2]); T.links.new(mx.outputs[0],o.inputs[0]); return m
G=[mat('g%d'%i,h) for i,h in enumerate(['3f7d1f','56992a','74b336','2f6a22','8fc443'])]; ST=mat('stem','5a6b2c',0); BR=mat('bark','5c4630',0)
def add(V,F,m):
    me=bpy.data.meshes.new('m'); me.from_pydata(V,[],F); me.materials.append(m); [setattr(p,'use_smooth',True) for p in me.polygons]
    o=bpy.data.objects.new('o',me); S.collection.objects.link(o)
def leaf(M,L,w,m,fold=.25,curl=.35,tip=1.,n=7):              # lá mọc theo +Y, gân giữa lõm, đầu cong
    V=[];F=[]
    for i in range(n+1):
        t=i/n; ww=w*math.sin(pi*min(1,t*.94+.04)**(.75*tip)); y=L*t; z=-curl*L*t*t
        V+= [M@Vector((-ww,y,z+fold*ww)),M@Vector((0,y,z)),M@Vector((ww,y,z+fold*ww))]
        if i: b=i*3; F+=[(b-3,b-2,b+1,b),(b-2,b-1,b+2,b+1)]
    add(V,F,m)
def stem(P,r,m):
    V=[];F=[]
    for i,p in enumerate(P):
        d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); a=d.orthogonal().normalized(); b=d.cross(a); q=r*(1-.7*i/len(P))
        V+=[p+a*q*math.cos(k*pi/2.5)+b*q*math.sin(k*pi/2.5) for k in range(5)]
        if i: F+=[((i-1)*5+k,(i-1)*5+(k+1)%5,i*5+(k+1)%5,i*5+k) for k in range(5)]
    add(V,F,m)
def frame(p,d,roll=0):                                       # ma trận với trục Y theo d, mặt lá hướng về máy quay (+Z)
    d=d.normalized(); z=Vector((R(-.5,.5),R(-.5,.5),1)); x=d.cross(z).normalized(); z=x.cross(d); M=Matrix((x,d,z)).transposed().to_4x4(); M.translation=p
    return M@Matrix.Rotation(roll,4,'Y')
if kind in('bush','flower'):
    for k in range(44):
        a=R(0,2*pi); rad=R(.1,.8)**.8 if k<34 else -.5; base=Vector((math.cos(a)*rad*.45,math.sin(a)*rad*.45,R(-.5,.2))); d=Vector((math.cos(a),math.sin(a),R(-.2,.5)))
        L=R(.35,.62)*(1.05-rad*.25); P=[base+d*L*t/5+Vector((0,-.1*(t/5)**2,0)) for t in range(6)]; stem(P,.007,BR)
        for i in range(1,6):
            for s in(-1,1):
                dd=(d+Vector((-d.y,d.x,0))*s*R(.6,1.3)).normalized(); leaf(frame(P[i],dd,R(-.6,.6)),R(.11,.18),R(.032,.05),random.choice(G),curl=R(.1,.6))
        leaf(frame(P[5],d,R(-.4,.4)),R(.13,.19),R(.036,.05),random.choice(G[1:3]+[G[4]]))
    if kind=='flower':
        C=[mat('f%d'%i,h,.3) for i,h in enumerate(['ff5a2a','ff7d3a','ff3f4f'])]; Y=mat('y','ffd84a',0)
        for k in range(26):
            a=R(0,2*pi); rad=.85*R(0,1)**.5; p=Vector((math.cos(a)*rad*.85,math.sin(a)*rad*.85,R(.45,.75))); m=random.choice(C); r0=R(0,1)
            for i in range(5): b=r0+i*2*pi/5; leaf(frame(p,Vector((math.cos(b),math.sin(b),R(.1,.4)))),R(.075,.1),.036,m,fold=.1,tip=1.6,n=4)
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.016,location=p+Vector((0,0,.03)),segments=8,ring_count=6); bpy.context.object.data.materials.append(Y)
if kind=='fern':
    for k in range(17):
        a=pi*(.04+.92*(k+R(-.2,.2)+.5)/17); L=R(1.25,1.85); z0=R(-.2,.5); P=[]
        for i in range(27):
            t=i/26; P.append(Vector((math.cos(a)*L*t*.62,-.93+math.sin(a)*L*t+.16*abs(math.cos(a))*t-(.3+.12*abs(math.cos(a)))*L*t*t*.62,z0+.5*t-.5*t*t)))
        stem(P,.011,ST); m=random.choice(G)
        for i in range(3,27):
            t=i/26; d=(P[i]-P[i-1]).normalized(); n=Vector((-d.y,d.x,0)); l=.27*math.sin(pi*(t*.93+.05)**.6)*L*.62
            for s in(-1,1): leaf(frame(P[i],n*s+d*.55,0),l,.02+.008*(1-t),m if R(0,1)<.7 else random.choice(G),fold=.1,curl=.25,n=4)
if kind=='vine':
    for k in range(17):
        x=-.88+1.76*(k+R(-.3,.3)+.5)/17; L=R(.9,1.93)*(1-.12*abs(x)); z=R(-.4,.4); ph=R(0,6); n=int(L*17)
        P=[Vector((x+.04*math.sin(ph+i*.22),1-L*i/n,z)) for i in range(n+1)]; stem(P,.007,ST)
        for i in range(n+1):
            for s in(-1,1):
                if R(0,1)<.88: leaf(frame(P[i],Vector((s*R(.5,1.1),-R(.3,1),R(0,.5))),R(-.5,.5)),R(.075,.135)*(1.1-.4*i/n),R(.03,.048),random.choice(G),fold=.2,curl=R(0,.5),tip=.8)
if kind=='broad':
    for k in range(17):
        a=pi*(.04+.92*(k+.5)/17)+R(-.1,.1); L=R(.75,1.5)*(.72+.28*math.sin(a)); b=Vector((R(-.08,.08),-.95,R(-.3,.4))); d=Vector((math.cos(a),math.sin(a)*1.1,R(0,.5))).normalized()
        q=b+d*L*.35; stem([b,b.lerp(q,.5),q],.014,ST); leaf(frame(q,d,R(-.7,.7)),L*.72,R(.085,.14),random.choice(G),fold=.35,curl=R(.25,.6),n=12)
if kind=='grass':
    for k in range(120):
        a=pi/2+R(-1,1)*1.05; L=R(.7,1.75); leaf(frame(Vector((R(-.3,.3),-.97,R(-.5,.5))),Vector((math.cos(a)*.75,math.sin(a),R(-.1,.4))),R(-.8,.8)),L,R(.012,.026),random.choice(G),fold=.4,curl=R(.05,.45),tip=.55,n=10)
L=bpy.data.lights.new('s','SUN'); L.energy=2.6; L.angle=.35; o=bpy.data.objects.new('s',L); o.rotation_euler=Euler((-.75,-.35,0)); S.collection.objects.link(o)
c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=2.04; o=bpy.data.objects.new('c',c); o.location=(0,0,6); S.collection.objects.link(o); S.camera=o
S.render.filepath=f'{out}/leaf_{kind}.png'; bpy.ops.render.render(write_still=True)
