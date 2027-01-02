/* GLSL kaynakları. WebGL1 ve WebGL2'de aynı metin derlenir. */
(function (g) {
  'use strict';
  const H = g.H, S = H.shaders = {};
  const P = 'precision highp float;\n';
  const PROJ = `
uniform vec4 uCam; uniform vec4 uProj;
vec4 proj(vec3 p){ float w=(uCam.z-p.z)/uCam.z; return vec4((p.x-uCam.x)*uProj.x, -(p.y-uCam.y)*uProj.y, uProj.z+uProj.w*p.z, w); }
`;
  const SKY = `
uniform vec3 uSky0, uSky1, uSky2;
vec3 skyCol(float v){ v=clamp(v,0.,1.); return v<.52 ? mix(uSky0,uSky1,smoothstep(0.,.52,v)) : mix(uSky1,uSky2,smoothstep(.55,1.42,v)); }
`;

  /* ---- Ana yüzey gölgelendiricisi ---- */
  S.uberV = (def) => P + def + PROJ + `
attribute vec3 aPos; attribute vec4 aNrm; attribute vec4 aCol; attribute vec2 aUV; attribute vec4 aExt;
uniform mat4 uModel; uniform float uTime; uniform vec4 uSway;
#ifdef BONES
uniform mat4 uBones[8];
#endif
varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec2 vUV; varying vec3 vM; varying float vS;
void main(){
  vec4 p=vec4(aPos,1.); vec3 n=aNrm.xyz; float sw=aExt.y/255.;
#ifdef BONES
  int bi=int(aExt.x+.5); mat4 B=uBones[0];
  if(bi==1)B=uBones[1]; else if(bi==2)B=uBones[2]; else if(bi==3)B=uBones[3]; else if(bi==4)B=uBones[4]; else if(bi==5)B=uBones[5]; else if(bi==6)B=uBones[6]; else if(bi==7)B=uBones[7];
  p=B*p; n=mat3(B[0].xyz,B[1].xyz,B[2].xyz)*n;
  p.xz*=1.+sw*uSway.w; p.x+=sw*(uSway.x+sin(uTime*6.5+p.y*.28+p.z*.35)*uSway.z); p.y+=sw*uSway.y; p.z+=sw*cos(uTime*5.3+p.x*.4+p.y*.2)*uSway.z*.8;
#endif
  p=uModel*p;
#ifndef BONES
  p.x+=sw*sin(uTime*1.7+p.y*.045+p.x*.07)*7.; p.y+=sw*cos(uTime*1.3+p.x*.09)*1.5;
#endif
  vP=p.xyz; vN=mat3(uModel[0].xyz,uModel[1].xyz,uModel[2].xyz)*n; vC=aCol; vUV=aUV; vM=vec3(max(aNrm.w,0.),aExt.z/255.,aExt.w/255.);
  gl_Position=proj(p.xyz); vS=.5-.5*gl_Position.y/gl_Position.w;
}`;
  S.uberF = (nl, def) => P + (def || '') + `
#define NL ${nl}
` + SKY + `
varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec2 vUV; varying vec3 vM; varying float vS;
uniform vec4 uCam; uniform sampler2D uTex; uniform sampler2D uNrm;
uniform vec3 uAmb,uGnd,uKey,uRim,uGlow; uniform vec4 uL[NL]; uniform vec3 uLC[NL]; uniform vec4 uTint; uniform vec2 uFog; uniform float uHero;
void main(){
  vec3 N=normalize(vN); 
  vec3 V=normalize(vec3(uCam.xy,uCam.z)-vP); if(uHero>.5&&dot(N,V)<-.12) N=-N;
  vec4 t=texture2D(uTex,vUV); vec4 nt=texture2D(uNrm,vUV); float tm=vM.z;
  vec2 nn=(nt.xy*2.-1.)*tm;
  vec3 T=abs(N.y)<.85?normalize(vec3(N.z,0.,-N.x)):vec3(1.,0.,0.); vec3 Bt=cross(N,T); if(abs(N.y)<.85&&Bt.y<0.)Bt=-Bt;
  N=normalize(N+T*nn.x*1.1+Bt*nn.y*1.1);
  vec3 alb=vC.rgb*vC.rgb*mix(vec3(1.),t.rgb*2.1,tm); float cav=mix(1.,nt.z*1.15,tm); float rough=clamp(vM.y+(nt.w-.5)*.45*tm,.06,1.); float metal=vM.x;
  float up=.5-.5*N.y;
  vec3 hemi=mix(uGnd,uAmb,smoothstep(.1,.95,up));
  vec3 Kd=normalize(vec3(-.42,-.74,.52)); float nk=max(dot(N,Kd),0.);
  vec3 c=alb*(hemi*cav+uKey*nk*.62)*(1.-metal*.45);
  vec3 R=reflect(-V,N); float sh=mix(90.,6.,rough);
  float eh=-R.y; vec3 env=mix(uGnd*.30,uAmb*.55,smoothstep(-.35,.10,eh))+uRim*1.55*smoothstep(.02,.34,eh)*smoothstep(.92,.40,eh)*(.55+.45*smoothstep(-.6,.6,-R.x))+uGnd*.55*smoothstep(-.35,-.9,eh);
  c+=(alb*1.25+.025)*env*metal*(1.-rough*.72)*cav;
  c+=uKey*pow(max(dot(R,Kd),0.),sh)*(1.-rough)*mix(vec3(.35),alb*2.4+.2,metal);
  for(int i=0;i<NL;i++){ vec3 d=uL[i].xyz-vP; float l2=dot(d,d); float r=uL[i].w; float a=max(0.,1.-l2/(r*r)); a*=a; vec3 L=d*inversesqrt(l2+.01); float nd=max(dot(N,L),0.)*.86+.14; vec3 Hh=normalize(L+V); float sp=pow(max(dot(N,Hh),0.),sh)*(1.-rough); c+=uLC[i]*a*(alb*nd*cav*1.5+sp*mix(vec3(.25),alb*2.+.15,metal)); }
  float fr=1.-max(dot(N,V),0.); fr=fr*fr*fr; float back=smoothstep(-.55,.75,-N.y*.85+abs(N.x)*.4);
  c+=uRim*fr*back*mix(.62,2.1,min(uHero,1.))*(.35+.65*cav);
  vec3 em=vC.rgb*vC.rgb*1.75+vC.rgb*.05; if(uHero>.5) em*=mix(.42,1.25,pow(max(dot(N,V),0.),1.6)); c=mix(c,em,vC.a); float gl=vC.a;
  c+=uGlow*t.a*t.a*tm*1.5; gl=max(gl,t.a*t.a*tm*.5);
  c=mix(c,uTint.rgb,uTint.a);
  float f=(1.-exp(-max(0.,-vP.z-uFog.x)*uFog.y))*(1.-gl*.55); vec3 fc=skyCol(vS); fc*=fc; c=mix(c,fc*.80,f);
  c=1.-exp(-c*1.55);
  gl_FragColor=vec4(sqrt(c),gl*(1.-f*.5));
}`;
  /* turbo gölgesi */
  S.ghostF = P + `varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec2 vUV; varying vec3 vM; varying float vS; uniform vec4 uTint; uniform vec4 uCam;
void main(){ vec3 V=normalize(vec3(uCam.xy,uCam.z)-vP); float f=1.-abs(dot(normalize(vN),V)); vec3 c=uTint.rgb*uTint.a*(.18+f*f*1.1); gl_FragColor=vec4(c,f*uTint.a*.4); }`;

  /* ---- Gökyüzü + ufuk katmanları, tek geçiş ---- */
  S.fullV = P + `attribute vec3 aPos; varying vec2 vUv; void main(){ vUv=aPos.xy*.5+.5; gl_Position=vec4(aPos.xy,1.,1.); }`;
  S.bgF = P + SKY + `
varying vec2 vUv; uniform sampler2D uFar,uMid,uNoise; uniform vec4 uScr; uniform vec4 uSun; uniform vec3 uRim,uHotC,uAcc; uniform float uTime,uFlash,uVeil,uAsp,uSummit; uniform vec4 uFeat;
void main(){
  vec2 p=vec2(vUv.x,1.-vUv.y); float px=uScr.z;
  vec2 q=vec2(p.x,p.y*uAsp);
  vec3 s=skyCol(p.y);
  float n1=texture2D(uNoise,vec2(q.x*.42+px*.02,q.y*.30-uTime*.008+uScr.x*.05)).r;
  float n2=texture2D(uNoise,vec2(q.x*.85-uTime*.011,q.y*.55+n1*.18+uScr.x*.11)).r;
  float cl=smoothstep(.32,.85,n1*.55+n2*.55);
  s*=.74+.52*cl;
  vec2 d=q-vec2(uSun.x+px*.03,uSun.y*uAsp); float r=length(d);
  float halo=exp(-r*3.1)*uSun.w; float disc=smoothstep(uSun.z+.006,uSun.z-.004,r);
  s+=uRim*halo*(.55+.35*cl); s=mix(s,mix(uRim,vec3(1.),.45),disc*uFeat.w);
  float an=atan(d.y,d.x); float ry=texture2D(uNoise,vec2(an*.55+uTime*.006,.31+uTime*.004)).a*texture2D(uNoise,vec2(an*1.3-uTime*.009,.72)).a;
  s+=uRim*smoothstep(.18,.75,ry)*exp(-r*1.35)*.42*uSun.w;
  /* kutup ışığı */
  if(uFeat.x>.01){ float w=texture2D(uNoise,vec2(q.x*.35+uTime*.012,uTime*.01)).a; float y=q.y-(.35+w*.55); float cu=texture2D(uNoise,vec2(q.x*1.9+w*.7+uTime*.02,.4)).g; float a=smoothstep(.42,0.,y)*smoothstep(-.03,.03,y)*(.3+cu); s+=mix(vec3(.18,.95,.66),vec3(.42,.42,1.),clamp(y*3.,0.,1.))*a*.55*uFeat.x; }
  s+=vec3(1.,.72,.78)*uFlash*(.25+cl*.55);
  float gl=disc*uFeat.w*.75+halo*.10;
  /* uzak mimari */
  vec2 uf=vec2((p.x-.5)*.94+.5+px*.021,p.y*uAsp*.47+uScr.x); vec4 a=texture2D(uFar,uf,1.1); float ra=clamp(a.a-texture2D(uFar,uf+vec2(.004,-.0045),1.1).a,0.,1.); a.rgb/=max(a.a,.004); a.a*=uVeil;
  vec3 deep=uSky0*.62+uSky1*.10; vec3 fog=skyCol(p.y)*(.82+.3*cl);
  float tx=texture2D(uNoise,uf*vec2(5.,2.5)).b; vec3 fc=mix(deep,fog,.44+a.g*.45+p.y*.12+(tx-.5)*.10)+uRim*(a.r*.16+ra*.55)*(.45+.55*cl)+uAcc*a.b*(.55+.2*sin(uTime*1.7+floor(uf.y*8.)*2.1))+uRim*uFlash*.25;
  s=mix(s,fc,a.a*.90);
  /* sis şeridi */
  float mi=texture2D(uNoise,vec2(q.x*.5+uTime*.014,q.y*.42+uScr.y*.6)).r; s=mix(s,fog*1.06,smoothstep(.38,.95,mi)*.46);
  vec2 um=vec2((p.x-.5)*.80+.5+px*.047,p.y*uAsp*.40+uScr.y); vec4 m=texture2D(uMid,um,.5); float rm=clamp(m.a-texture2D(uMid,um+vec2(.005,-.005),.5).a,0.,1.); m.rgb/=max(m.a,.004); m.a*=uVeil;
  float ty=texture2D(uNoise,um*vec2(4.,2.)).b; vec3 mc=mix(deep,fog,.13+m.g*.4+p.y*.14+(ty-.5)*.09)+uRim*(m.r*.18+rm*.7)*(.4+.6*cl)+uAcc*m.b*.8+uRim*uFlash*.18;
  s=mix(s,mc,m.a*.93); gl=max(gl*(1.-m.a),m.b*m.a*.7*uVeil);
  float m2=texture2D(uNoise,vec2(q.x*.36-uTime*.019,q.y*.33+uScr.y*1.1+.5)).r; s=mix(s,fog*1.1,smoothstep(.45,1.,m2)*.34);
  /* zirve ışığı */
  s+=mix(uRim,vec3(1.,.93,.72),.6)*uSummit*pow(1.-p.y,2.2)*.95;
  gl_FragColor=vec4(s,clamp(gl,0.,1.));
}`;

  /* ---- Akışkan ışıklar: birim dörtgen, mod başına ayrı program ---- */
  S.flowV = P + PROJ + `attribute vec3 aPos; attribute vec2 aUV; uniform mat4 uModel; varying vec2 vU; varying vec3 vP; void main(){ vec4 p=uModel*vec4(aPos,1.); vU=aUV; vP=p.xyz; gl_Position=proj(p.xyz); }`;
  const FH = P + `varying vec2 vU; varying vec3 vP; uniform sampler2D uNoise; uniform float uTime; uniform vec4 uA,uB,uC,uPr; float nz(vec2 p){return texture2D(uNoise,p).r;}\n`;
  /* uA çekirdek, uB orta, uC kenar rengi (a: şiddet); uPr serbest */
  S.jet = FH + `void main(){ float y=vU.y,x=vU.x*2.-1.; float n=nz(vec2(x*.22+uPr.x,y*.55-uTime*2.3)); float n2=nz(vec2(x*.5-uPr.x,y*1.1-uTime*3.7));
  x+=(n-.5)*1.1*y; float w=mix(.62,.16,pow(y,.7))*(.8+.45*n2); float d=abs(x)/w; float body=smoothstep(1.,.12,d)*pow(1.-y,.85)*smoothstep(1.,.55,y+(1.-n)*.45);
  float core=smoothstep(.5,0.,d)*pow(max(0.,1.-y*1.7),1.2); float dia=.72+.28*cos(y*34.-uTime*30.)*step(y,.5);
  vec3 c=uC.rgb*body+uB.rgb*body*body*1.1+uA.rgb*core*1.3*dia; c*=uPr.y; gl_FragColor=vec4(c,(core+body*.4)*uPr.y*.8); }`;
  S.spray = FH + `void main(){ float y=vU.y,x=vU.x*2.-1.; float n=nz(vec2(y*.9-uTime*1.9,x*.22+.2)); float n2=nz(vec2(y*2.1-uTime*3.1,x*.5)); float w=mix(.30,.92,pow(y,.55)); x+=(n-.5)*.75*y; float d=abs(x)/w;
  float e=uPr.x; float b=smoothstep(1.,.25,d+(n2-.5)*.7)*smoothstep(e,e-.16,y+(n-.5)*.12)*smoothstep(0.,.03,y); float k=smoothstep(.62,0.,d+(n-.5)*.5)*b;
  vec3 c=uC.rgb*b*1.05+uB.rgb*b*k*1.2+uA.rgb*pow(k,2.4)*1.2; gl_FragColor=vec4(c*uPr.y,b*.55*uPr.y); }`;
  S.laser = FH + `void main(){ float y=vU.x,x=vU.y*2.-1.; float n=nz(vec2(y*2.2+uTime*1.3,uTime*.9)); float n2=nz(vec2(y*4.1-uTime*2.7,.6)); float a=x+(n-.5)*.42; float b=x-(n2-.5)*.62;
  float core=smoothstep(.17,.02,abs(x)); float arc=smoothstep(.09,0.,abs(a))*.9+smoothstep(.07,0.,abs(b))*.7; float halo=exp(-abs(x)*4.6);
  vec3 c=uA.rgb*core*1.4+uB.rgb*(arc+halo*.75)+uC.rgb*halo*.55; c*=uPr.x; gl_FragColor=vec4(c,(core+arc*.6)*uPr.x); }`;
  S.column = FH + `void main(){ float x=vU.x*2.-1.,y=vU.y; float e=pow(max(0.,1.-abs(x)),.8); float n=nz(vec2(x*.32+.1,y*.5+uTime*.85)); float n2=nz(vec2(x*.9,y*.35+uTime*1.35)); float l=smoothstep(.45,.9,n*.55+n2*.55);
  float f=smoothstep(0.,.16,y)*smoothstep(1.,.72,y); float ed=smoothstep(.80,.98,abs(x))*smoothstep(1.,.985,abs(x)); vec3 c=(uB.rgb*(.10+l*.62)*e+uA.rgb*pow(l,3.)*e*.55+uB.rgb*ed*.24)*f; gl_FragColor=vec4(c*uPr.x,0.); }`;
  S.wind = FH + `void main(){ float y=vU.y,x=vU.x; float t=uTime*uPr.x; float n=nz(vec2(x*.55-t*.75,y*1.7)); float n2=nz(vec2(x*.25-t*1.15,y*3.4+.3)); float l=smoothstep(.55,.92,n*.5+n2*.62); float f=smoothstep(0.,.18,y)*smoothstep(1.,.82,y);
  vec3 c=(uB.rgb*(.06+l*.55)+uA.rgb*pow(l,3.)*.5)*f; gl_FragColor=vec4(c*uPr.y,0.); }`;
  S.shield = FH + `void main(){ vec2 p=vU*2.-1.; float r=length(p); float a=atan(p.y,p.x); float n=nz(vec2(a*.48+uTime*.12,r*.7-uTime*.25)); float n2=nz(vec2(a*.95-uTime*.2,r*.4+uTime*.33));
  float rim=smoothstep(.62,.93,r)*smoothstep(1.,.94,r); float ed=smoothstep(.045,0.,abs(r-.92)); float f=smoothstep(.45,.85,n*.6+n2*.5)*smoothstep(.98,.6,r)*smoothstep(.25,.8,r); float hl=smoothstep(.5,0.,length(p-vec2(-.42,-.5)))*.25;
  vec3 c=uB.rgb*(rim*.55+f*.35)+uA.rgb*(ed*(.45+.7*n)+hl); gl_FragColor=vec4(c*uPr.x,ed*.5*uPr.x); }`;
  S.field = FH + `void main(){ vec2 p=vU*2.-1.; float r=length(p); float a=atan(p.y,p.x); float w=fract(r*3.-uTime*.55*uPr.x); float n=nz(vec2(a*.48,r*.5-uTime*.2*uPr.x)); float ring=smoothstep(.0,.12,w)*smoothstep(.34,.12,w); float f=smoothstep(1.,.9,r)*smoothstep(.12,.4,r);
  float ed=smoothstep(.02,0.,abs(r-.965)); vec3 c=uB.rgb*(ring*(.10+.40*n)*f*(1.15-r)+ed*.26)+uB.rgb*exp(-r*5.)*.35; gl_FragColor=vec4(c,ed*.12); }`;
  S.cone = FH + `void main(){ float y=vU.y,x=vU.x*2.-1.; float w=mix(.16,1.,y); float d=abs(x)/w; float n=nz(vec2(x*.35/w+uTime*.01,y*.25-uTime*.02)); float b=smoothstep(1.,.0,d)*pow(1.-y,1.5)*(.55+.65*n); gl_FragColor=vec4(uB.rgb*b*uPr.x,0.); }`;
  /* yükselen felaket: saydam karışım */
  S.pursuit = FH + `void main(){ float x=vP.x*.0045,y=(vP.y-uPr.x)*.0045; float t=uTime; float wave=(nz(vec2(x*1.3+t*.07,t*.09))-.5)*.16+(nz(vec2(x*3.1-t*.13,t*.17))-.5)*.07; float s=y+.02-wave;
  float n=nz(vec2(x*.9+t*.02,y*.8+t*.16)); float n2=texture2D(uNoise,vec2(x*1.7-t*.03,y*1.5+t*.22+n*.25)).g; float cr=smoothstep(.42,.86,n2*.75+n*.35);
  vec3 body=mix(uC.rgb,uB.rgb,cr); body=mix(body,uA.rgb,smoothstep(.70,1.,cr*n+.28*n2)); float lip=exp(-max(s,0.)*24.); body+=uA.rgb*lip*.95; float a=smoothstep(-.004,.012,s)*mix(1.,.90,uPr.z);
  float hz=exp(min(s,0.)*7.5)*(1.-step(0.,s)); float h2=nz(vec2(x*1.1,y*1.2+t*.45)); vec3 ha=uB.rgb*hz*(.30+.55*h2); float ga=max(a,hz*.35*uPr.z);
  gl_FragColor=vec4(body*a+ha*(1.-a),ga); }`;
  S.portal = FH + `void main(){ vec2 p=vU*2.-1.; float r=length(p*vec2(1.,.9)); float a=atan(p.y,p.x); float ry=texture2D(uNoise,vec2(a*.64+uTime*.012,.2)).a*texture2D(uNoise,vec2(a*1.6-uTime*.02,.7)).a; float b=exp(-r*2.6)*1.2+smoothstep(.2,.8,ry)*exp(-r*1.7)*.75; b*=smoothstep(1.,.7,max(abs(p.x),abs(p.y))); gl_FragColor=vec4((uB.rgb*b+uA.rgb*b*b*.6)*uPr.x,b*.25*uPr.x); }`;

  /* ---- Sprite yığını ---- */
  S.sprV = P + PROJ + `attribute vec3 aPos; attribute vec2 aUV; attribute vec4 aCol; attribute vec4 aExt; varying vec2 vU; varying vec4 vC; varying float vA; void main(){ vU=aUV; vC=aCol; vA=aExt.x/255.; gl_Position=proj(aPos); }`;
  S.sprF = P + `varying vec2 vU; varying vec4 vC; varying float vA; uniform sampler2D uTex; void main(){ float a=texture2D(uTex,vU).a*vC.a; gl_FragColor=vec4(vC.rgb*a,a*(1.-vA)); }`;

  /* ---- Son işlem ---- */
  S.brightF = P + `varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPx; void main(){ vec4 c=vec4(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.); vec4 s=texture2D(uTex,vUv+o*uPx); c.rgb+=s.rgb*s.rgb*s.a; } gl_FragColor=vec4(c.rgb*.25,1.); }`;
  S.downF = P + `varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPx; void main(){ vec3 c=texture2D(uTex,vUv).rgb*4.; c+=texture2D(uTex,vUv+uPx).rgb+texture2D(uTex,vUv-uPx).rgb+texture2D(uTex,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(uTex,vUv+vec2(-uPx.x,uPx.y)).rgb; gl_FragColor=vec4(c/8.,1.); }`;
  S.upF = P + `varying vec2 vUv; uniform sampler2D uTex,uTex2; uniform vec2 uPx; uniform float uK; void main(){ vec3 c=texture2D(uTex,vUv+vec2(-uPx.x*2.,0.)).rgb+texture2D(uTex,vUv+vec2(uPx.x*2.,0.)).rgb+texture2D(uTex,vUv+vec2(0.,uPx.y*2.)).rgb+texture2D(uTex,vUv+vec2(0.,-uPx.y*2.)).rgb; c+=2.*(texture2D(uTex,vUv+uPx).rgb+texture2D(uTex,vUv-uPx).rgb+texture2D(uTex,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(uTex,vUv+vec2(-uPx.x,uPx.y)).rgb); gl_FragColor=vec4(c/12.*uK+texture2D(uTex2,vUv).rgb,1.); }`;
  S.compF = (bloom) => P + (bloom ? '#define BLOOM\n' : '') + `varying vec2 vUv; uniform sampler2D uTex,uBloom; uniform vec4 uW0,uW1; uniform float uAsp,uTime,uAb,uFade,uSat; uniform vec3 uFlashC; uniform float uFlashA; uniform vec3 uVig; uniform vec4 uDark;
float wav(vec4 w,inout vec2 uv){ vec2 d=(uv-w.xy)*vec2(1.,uAsp); float r=length(d); float k=smoothstep(.05,0.,abs(r-w.z))*w.w; uv-=normalize(d+1e-5)*k*.022/vec2(1.,uAsp); return k; }
void main(){ vec2 uv=vUv; if(uW0.w>.001)wav(uW0,uv); if(uW1.w>.001)wav(uW1,uv);
  vec3 c; if(uAb>.001){ vec2 o=(uv-.5)*uAb*.016; c=vec3(texture2D(uTex,uv+o).r,texture2D(uTex,uv).g,texture2D(uTex,uv-o).b); } else c=texture2D(uTex,uv).rgb;
#ifdef BLOOM
  vec3 b=texture2D(uBloom,uv).rgb; c=sqrt(c*c+b*.80);
#endif
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat); c=mix(c,c*c*(3.-2.*c),.32);
  if(uDark.w>.001){ float dd=length((vUv-uDark.xy)*vec2(1.,uAsp)); float li=smoothstep(uDark.z*1.55,uDark.z*.42,dd); float mx=max(c.r,max(c.g,c.b)); float gw=smoothstep(.62,1.,mx)*smoothstep(.12,.5,mx-min(c.r,min(c.g,c.b)))*.75; c*=mix(1.,max(li,gw)*.985+.015,uDark.w); }
  vec2 v=vUv-.5; float vg=smoothstep(.42,.98,length(v*vec2(1.05,1.)));
  c=mix(c,uVig*c,vg*.72); c=mix(c,uFlashC,uFlashA); c*=uFade;
  float h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+uTime*7.)); c+=(h-.5)/160.;
  gl_FragColor=vec4(c,1.); }`;
})(typeof window !== 'undefined' ? window : globalThis);
