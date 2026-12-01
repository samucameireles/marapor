/* Marapor · motor 3D em WebGL2: pedras com traçado de raios, metais, poeira de luz e brilho de lente */
(function () {
  'use strict';
  const M = (window.Marapor = window.Marapor || {});
  const MAXP = 128, MAXS = 24;

  /* ----- estúdio de luz (gravado uma vez em textura) ----- */
  const FS_QUAD = `#version 300 es
  out vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;

  const FS_ENV = `#version 300 es
  precision highp float; in vec2 vUv; out vec4 o; uniform float uScale;
  float panel(vec3 d, vec3 c, float w, float h, float soft){
    c=normalize(c); vec3 up=abs(c.y)>0.95?vec3(0,0,1):vec3(0,1,0);
    vec3 r=normalize(cross(up,c)), u=cross(c,r); float z=dot(d,c); if(z<=0.0) return 0.0;
    vec2 q=vec2(dot(d,r),dot(d,u))/z;
    float shade=0.62+0.38*smoothstep(-h,h,q.y)+0.12*sin(q.x/max(w,0.01)*7.0)*step(0.2,w);
    return shade*smoothstep(w+soft,w-soft,abs(q.x))*smoothstep(h+soft,h-soft,abs(q.y));
  }
  float hash(vec3 p){ p=fract(p*0.3183099+vec3(0.1,0.2,0.3)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  void main(){
    float phi=(vUv.x-0.5)*6.2831853, th=(vUv.y-0.5)*3.14159265;
    vec3 d=vec3(cos(th)*sin(phi), sin(th), cos(th)*cos(phi));
    vec3 c=mix(vec3(0.012,0.018,0.018), vec3(0.085,0.100,0.100), smoothstep(-0.3,0.9,d.y));
    /* faixas finas: dão contraste entre facetas vizinhas */
    float az=atan(d.x,d.z);
    c+=vec3(0.55,0.62,0.60)*smoothstep(0.80,0.98,sin(az*7.0+d.y*4.0))*smoothstep(-0.15,0.2,d.y)*smoothstep(0.85,0.45,d.y);
    c+=vec3(0.30,0.34,0.36)*smoothstep(0.86,0.99,sin(az*11.0-d.y*9.0))*smoothstep(0.1,-0.4,d.y);
    c+=vec3(1.00,0.97,0.92)*4.6*panel(d,vec3(-0.55,0.62,0.56),0.34,0.24,0.05);
    c+=vec3(0.80,0.92,1.00)*3.4*panel(d,vec3(0.92,0.18,0.34),0.07,0.62,0.025);
    c+=vec3(1.00,0.93,0.82)*3.0*panel(d,vec3(0.20,0.80,-0.55),0.60,0.13,0.05);
    c+=vec3(0.90,0.97,0.95)*2.0*panel(d,vec3(-0.96,-0.05,-0.22),0.05,0.55,0.02);
    c+=vec3(1.00,0.80,0.55)*0.85*panel(d,vec3(0.15,-0.92,0.35),0.75,0.40,0.35);
    c+=vec3(1.0)*1.5*panel(d,vec3(0.42,-0.12,0.90),0.10,0.10,0.04);
    c+=vec3(1.0)*0.75*panel(d,vec3(-0.30,-0.30,0.90),0.30,0.035,0.02);
    c+=vec3(0.95,0.98,1.0)*2.4*panel(d,vec3(0.55,0.55,-0.62),0.08,0.30,0.02);
    c+=vec3(0.55,0.85,0.75)*0.9*panel(d,vec3(-0.65,-0.45,-0.62),0.45,0.12,0.08);
    /* pontos de luz pequenos: cintilação */
    vec3 g=d*9.0; vec3 id=floor(g); vec3 f=fract(g)-0.5; float h=hash(id);
    if(h>0.80) c+=vec3(2.6+3.0*fract(h*37.0))*smoothstep(0.26,0.06,length(f))*(0.5+0.5*vec3(fract(h*11.0),fract(h*23.0),fract(h*31.0)));
    o=vec4(c*uScale,1.0);
  }`;

  const ENVFN = `
  uniform sampler2D uEnv; uniform float uEnvGain; uniform float uSpin;
  vec3 env(vec3 d, float lod){
    float cs=cos(uSpin), sn=sin(uSpin); d=vec3(cs*d.x+sn*d.z, d.y, -sn*d.x+cs*d.z);
    vec2 uv=vec2(atan(d.x,d.z)/6.2831853+0.5, asin(clamp(d.y,-1.0,1.0))/3.14159265+0.5);
    return textureLod(uEnv,uv,lod).rgb*uEnvGain;
  }`;

  const VS_GEM = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aR;
  uniform mat4 uVP, uModel; out vec3 vP; flat out vec3 vN; flat out float vR;
  void main(){ vP=aP; vN=aN; vR=aR; gl_Position=uVP*uModel*vec4(aP,1.0); }`;

  const FS_GEM = (bounces) => `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  in vec3 vP; flat in vec3 vN; flat in float vR; out vec4 o;
  uniform sampler2D uPlanes; uniform int uShape, uCount;
  uniform vec3 uCam; uniform mat3 uRot;
  uniform vec3 uTint, uTint2; uniform float uBi, uIor, uDisp, uDensity;
  ${ENVFN}
  float hash(vec3 p){ p=fract(p*0.3183099+vec3(0.1,0.2,0.3)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
  vec3 tintAt(vec3 p){
    if(uBi<0.5) return uTint;
    if(uBi<1.5) return mix(uTint,uTint2,smoothstep(0.34,0.62,length(p.xz*vec2(1.25,0.9))));       /* melancia */
    return mix(uTint,uTint2,smoothstep(-0.35,0.75,p.y+0.18*(noise(p*2.2)-0.5)));                   /* bruto em duas cores */
  }
  void main(){
    vec3 I=normalize(vP-uCam); vec3 N=vN; float rough=vR;
    if(rough>0.5){
      float a=atan(vP.z,vP.x);
      float s=sin(a*58.0+noise(vP*vec3(5.0,0.6,5.0))*9.0)*0.5+sin(a*23.0+noise(vP*vec3(3.0,0.4,3.0))*7.0)*0.5;
      vec3 t=normalize(cross(vec3(0,1,0),N)+1e-4);
      vec3 b=vec3(noise(vP*9.0),noise(vP*9.0+19.0),noise(vP*9.0+47.0))-0.5;
      float side=1.0-abs(N.y);
      float chip=smoothstep(0.5,0.9,noise(vP*vec3(2.2,5.5,2.2)));
      N=normalize(N + t*s*0.15*side + b*(0.04+0.12*chip) + (vec3(noise(vP*31.0),noise(vP*31.0+5.0),noise(vP*31.0+9.0))-0.5)*0.05);
      if(dot(N,-I)<0.05) N=normalize(N-I*(0.06-dot(N,-I)));
    }
    float r0=pow((uIor-1.0)/(uIor+1.0),2.0);
    float c0=clamp(dot(-I,N),0.0,1.0);
    float F=r0+(1.0-r0)*pow(1.0-c0,5.0);
    vec3 col=env(uRot*reflect(I,N), rough*1.5)*F*(0.62+rough*0.9);
    vec3 D=refract(I,N,1.0/uIor); vec3 P=vP; float tp=1.0-F, path=0.0;
    if(dot(D,vN)>-0.02) D=normalize(D-vN*(dot(D,vN)+0.06));
    float lod=rough*3.0;
    vec3 A=vec3(1.0);
    for(int b=0;b<${bounces};b++){
      float best=1e9; vec3 hn=-vN;
      for(int i=0;i<uCount;i++){
        vec4 pl=texelFetch(uPlanes,ivec2(i,uShape),0);
        float dn=dot(pl.xyz,D);
        if(dn>1e-4){ float t=(pl.w-dot(pl.xyz,P))/dn; if(t<best){best=t; hn=pl.xyz;} }
      }
      best=max(best,0.0); P+=D*best; path+=best;
      vec3 tint=tintAt(P-D*best*0.5);
      A=pow(max(tint,vec3(0.002)), vec3(path*uDensity));
      vec3 o1=refract(D,-hn,uIor);
      if(dot(o1,o1)<0.5){ D=reflect(D,hn); continue; }
      float co=clamp(dot(o1,hn),0.0,1.0);
      float fr=r0+(1.0-r0)*pow(1.0-co,5.0);
      vec3 oR=refract(D,-hn,uIor-uDisp), oB=refract(D,-hn,uIor+uDisp);
      if(dot(oR,oR)<0.5) oR=o1; if(dot(oB,oB)<0.5) oB=o1;
      vec3 e=vec3(env(uRot*oR,lod).r, env(uRot*o1,lod).g, env(uRot*oB,lod).b);
      col+=tp*(1.0-fr)*e*A;
      tp*=max(fr,0.16);
      D=reflect(D,hn);
    }
    col+=tp*env(uRot*D,1.0+lod)*A*0.9;
    col+=pow(uTint,vec3(1.6))*0.018*(1.0-exp(-path));
    if(rough>0.5){
      vec3 wn=uRot*N;
      vec3 tint=tintAt(vP*0.85);
      float cloud=noise(vP*3.4)*0.6+noise(vP*8.5)*0.4;
      vec3 body=tint*(env(wn,5.5)*0.55+env(uRot*reflect(I,N),4.0)*0.35+vec3(0.05))*(0.45+1.1*cloud*cloud);
      col=mix(col*(0.65+0.5*tint), body, 0.42);
      col+=env(uRot*reflect(I,N),0.6)*pow(noise(vP*14.0),3.0)*0.10;
    }
    o=vec4(col,1.0);
  }`;

  const VS_METAL = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
  uniform mat4 uVP, uModel; out vec3 vW; out vec3 vN; out vec3 vL;
  void main(){ vec4 w=uModel*vec4(aP,1.0); vW=w.xyz; vL=aP; vN=mat3(uModel)*aN; gl_Position=uVP*w; }`;

  const FS_METAL = `#version 300 es
  precision highp float; in vec3 vW; in vec3 vN; in vec3 vL; out vec4 o;
  uniform vec3 uCamW, uF0; uniform float uRough;
  ${ENVFN}
  float hash(vec3 p){ p=fract(p*0.3183099+vec3(0.1,0.2,0.3)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  void main(){
    vec3 V=normalize(uCamW-vW); vec3 N=normalize(vN); if(dot(N,V)<0.0) N=-N;
    N=normalize(N+(vec3(hash(floor(vL*160.0)),hash(floor(vL*160.0)+3.0),hash(floor(vL*160.0)+7.0))-0.5)*0.018);
    vec3 R=reflect(-V,N); float nv=clamp(dot(N,V),0.0,1.0);
    vec3 F=uF0+(1.0-uF0)*pow(1.0-nv,5.0);
    vec3 spec=env(R,uRough*7.0)*0.85+env(R,3.6)*0.35;
    vec3 col=F*(spec + env(N,6.5)*0.35 + vec3(0.025));
    o=vec4(col,1.0);
  }`;

  const VS_DUST = `#version 300 es
  layout(location=0) in vec4 a; uniform mat4 uVP; uniform float uTime, uScroll, uPx; out float vA;
  void main(){
    vec3 p=a.xyz;
    p.y=mod(p.y + uTime*(0.025+0.05*a.w) + uScroll*(0.6+a.w*1.8) + 5.0, 10.0)-5.0;
    p.x+=sin(uTime*0.11+a.w*40.0)*0.25;
    gl_Position=uVP*vec4(p,1.0);
    gl_PointSize=uPx*(1.0+a.w*a.w*7.0)*(10.0/(10.0-p.z));
    float tw=0.55+0.45*sin(uTime*(0.5+a.w)+a.w*90.0);
    vA=tw*(a.w>0.86?0.10:0.34);
  }`;
  const FS_DUST = `#version 300 es
  precision highp float; in float vA; out vec4 o;
  void main(){ float d=length(gl_PointCoord-0.5)*2.0; float k=smoothstep(1.0,0.15,d); o=vec4(vec3(0.55,0.78,0.68)*k*vA,0.0); }`;

  const FS_BRIGHT = `#version 300 es
  precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThr;
  void main(){ vec3 s=vec3(0.0);
    for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2){ vec3 c=texture(uTex,vUv+uTexel*vec2(x,y)).rgb;
      float l=max(c.r,max(c.g,c.b)); s+=min(c*max(l-uThr,0.0)/max(l,1e-3),vec3(6.0)); }
    o=vec4(s*0.25,1.0); }`;
  const FS_BLUR = `#version 300 es
  precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
  void main(){ float w[5]=float[](0.227,0.194,0.121,0.054,0.016); vec3 s=texture(uTex,vUv).rgb*w[0];
    for(int i=1;i<5;i++) s+=(texture(uTex,vUv+uDir*float(i)).rgb+texture(uTex,vUv-uDir*float(i)).rgb)*w[i];
    o=vec4(s,1.0); }`;
  const FS_COMP = `#version 300 es
  precision highp float; in vec2 vUv; out vec4 o;
  uniform sampler2D uScene, uB1, uB2; uniform vec3 uBg; uniform float uDim, uInv, uBloom, uAlphaOut; uniform vec2 uTexel;
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
  void main(){
    vec4 s=texture(uScene,vUv); float a=clamp(s.a,0.0,1.0);
    vec3 obj=a>0.002? pow(aces(s.rgb/a*0.92),vec3(1.0/2.2)) : vec3(0.0);
    vec3 glow=texture(uB1,vUv).rgb*0.55+texture(uB2,vUv).rgb*0.55;
    /* raios finos nos reflexos mais fortes */
    vec3 st=vec3(0.0);
    for(int i=1;i<=7;i++){ float f=float(i); float w=(1.0-f/8.0);
      vec2 u1=uTexel*vec2(f*3.0,f*3.0), u2=uTexel*vec2(f*3.0,-f*3.0);
      st+=w*w*(max(texture(uB1,vUv+u1).rgb-0.55,0.0)+max(texture(uB1,vUv-u1).rgb-0.55,0.0)+max(texture(uB1,vUv+u2).rgb-0.55,0.0)+max(texture(uB1,vUv-u2).rgb-0.55,0.0)); }
    vec3 light=(glow*uBloom+st*0.09*uBloom)*uDim;
    vec3 dust=a>0.002? vec3(0.0) : s.rgb;
    if(uAlphaOut>0.5){ vec3 add=light*0.5; float al=clamp(a+max(add.r,max(add.g,add.b)),0.0,1.0); o=vec4(obj*a+add,al); return; }
    vec3 c=mix(uBg, mix(uBg,obj,uDim), a) + light*0.62 + dust*0.5*mix(uDim,1.0,0.6);
    o=vec4(c,1.0);
  }`;

  function Motor(canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: !!opts.alpha, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
    if (!gl) throw new Error('WebGL2 indisponível');
    const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    if (!hdr) throw new Error('Sem texturas HDR');
    const mobile = opts.mobile || false;
    const { M4 } = M.geo;

    function shader(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s;
    }
    function program(vs, fs) {
      const p = gl.createProgram(), a = shader(gl.VERTEX_SHADER, vs), b = shader(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Shader: ' + (gl.getShaderInfoLog(b) || gl.getShaderInfoLog(a) || gl.getProgramInfoLog(p)));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
      return { p, u };
    }
    const prog = {
      env: program(FS_QUAD, FS_ENV), gem: program(VS_GEM, FS_GEM(mobile ? 3 : 6)), metal: program(VS_METAL, FS_METAL),
      dust: program(VS_DUST, FS_DUST), bright: program(FS_QUAD, FS_BRIGHT), blur: program(FS_QUAD, FS_BLUR), comp: program(FS_QUAD, FS_COMP),
    };

    function texture(w, h, ifmt, fmt, type, filter, data = null, mip = false) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    const emptyVao = gl.createVertexArray();
    /* ambiente */
    const EW = 1024, EH = 512;
    const envTex = texture(EW, EH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, null, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    const envFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, envFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, envTex, 0);
    gl.viewport(0, 0, EW, EH); gl.useProgram(prog.env.p); gl.uniform1f(prog.env.u.uScale, 1); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, envTex); gl.generateMipmap(gl.TEXTURE_2D);

    const planeTex = texture(MAXP, MAXS, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
    let shapeCount = 0;

    function vao(data, usage = gl.STATIC_DRAW) {
      const v = gl.createVertexArray(), b = gl.createBuffer();
      gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([loc, n, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 28, off); });
      gl.bindVertexArray(null);
      return { v, b, n: data.length / 7 };
    }
    const mesh = (data) => vao(data);
    function shape(solid) {
      const s = { row: shapeCount++, ...vao(solid.data, gl.DYNAMIC_DRAW), planes: 0 };
      update(s, solid); return s;
    }
    function update(s, solid) {
      const n = Math.min(MAXP, solid.count);
      gl.bindTexture(gl.TEXTURE_2D, planeTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, s.row, n, 1, gl.RGBA, gl.FLOAT, solid.planes.subarray(0, n * 4));
      gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferData(gl.ARRAY_BUFFER, solid.data, gl.DYNAMIC_DRAW);
      s.n = solid.data.length / 7; s.planes = n;
    }

    /* poeira */
    const DUST = mobile ? 260 : 620, dustData = new Float32Array(DUST * 4);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < DUST; i++) dustData.set([(rnd() - 0.5) * 13, (rnd() - 0.5) * 10, (rnd() - 0.5) * 7, rnd()], i * 4);
    const dustVao = gl.createVertexArray(), dustBuf = gl.createBuffer();
    gl.bindVertexArray(dustVao); gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf); gl.bufferData(gl.ARRAY_BUFFER, dustData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);

    /* alvos */
    let W = 0, H = 0, msFb, msColor, msDepth, scene, sceneFb, levels = [];
    let samples = Math.min(mobile ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES));
    function target(w, h) {
      const t = texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR), f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Alvo de desenho não suportado');
      return { t, f, w, h };
    }
    /* cw, ch: tamanho da tela de desenho (só muda se a janela mudar);
       escala: resolução interna da cena, que pode cair em aparelhos fracos sem mexer na tela */
    function resize(cw, ch, escala = 1) {
      cw = Math.max(2, Math.round(cw)); ch = Math.max(2, Math.round(ch));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const w = Math.max(2, Math.round(cw * escala)), h = Math.max(2, Math.round(ch * escala));
      if (w === W && h === H) return; W = w; H = h;
      if (msFb) { gl.deleteFramebuffer(msFb); gl.deleteRenderbuffer(msColor); gl.deleteRenderbuffer(msDepth); gl.deleteFramebuffer(sceneFb); gl.deleteTexture(scene); levels.forEach((l) => l.forEach((x) => { gl.deleteFramebuffer(x.f); gl.deleteTexture(x.t); })); }
      msFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
      msColor = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msColor);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msColor);
      msDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msDepth);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msDepth);
      if (samples && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        /* alguns celulares não suavizam bordas neste formato: segue sem suavização */
        samples = 0; gl.getError();
        gl.bindRenderbuffer(gl.RENDERBUFFER, msColor); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA16F, w, h);
        gl.bindRenderbuffer(gl.RENDERBUFFER, msDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      }
      const s = target(w, h); scene = s.t; sceneFb = s.f;
      levels = [4, 10].map((k) => { const lw = Math.max(2, w >> (k === 4 ? 2 : 3)), lh = Math.max(2, h >> (k === 4 ? 2 : 3)); return [target(lw, lh), target(lw, lh)]; });
    }

    function quad(p, tex, fb, w, h, set) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.useProgram(p.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(p.u.uTex, 0); set && set(p.u);
      gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /* items: {gem, shape, model, mat} ou {mesh, model, metal} */
    function render({ items, cam = [0, 0, 10], fov = Math.PI / 6, time = 0, scroll = 0, dim = 1, bg = [0.027, 0.063, 0.051], bloom = 1, spin = 0, dust = true, view }) {
      const vp = M4.mul(M4.perspective(fov, W / H, 0.5, 60), M4.t(-cam[0], -cam[1], -cam[2]));
      gl.bindFramebuffer(gl.FRAMEBUFFER, msFb); gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, envTex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, planeTex);

      const m = prog.metal; gl.useProgram(m.p); gl.disable(gl.CULL_FACE);
      gl.uniform1i(m.u.uEnv, 0); gl.uniform1f(m.u.uEnvGain, 1); gl.uniform1f(m.u.uSpin, spin);
      gl.uniformMatrix4fv(m.u.uVP, false, vp); gl.uniform3fv(m.u.uCamW, cam);
      for (const it of items) {
        if (!it.mesh) continue;
        gl.uniformMatrix4fv(m.u.uModel, false, it.model); gl.uniform3fv(m.u.uF0, it.metal.f0); gl.uniform1f(m.u.uRough, it.metal.rough);
        gl.bindVertexArray(it.mesh.v); gl.drawArrays(gl.TRIANGLES, 0, it.mesh.n);
      }
      const g = prog.gem; gl.useProgram(g.p); gl.enable(gl.CULL_FACE);
      gl.uniform1i(g.u.uEnv, 0); gl.uniform1i(g.u.uPlanes, 1); gl.uniform1f(g.u.uSpin, spin);
      gl.uniformMatrix4fv(g.u.uVP, false, vp);
      for (const it of items) {
        if (!it.shape) continue;
        const a = it.model, s2 = a[0] * a[0] + a[1] * a[1] + a[2] * a[2], s = Math.sqrt(s2);
        const d = [cam[0] - a[12], cam[1] - a[13], cam[2] - a[14]];
        const camObj = [(a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) / s2, (a[4] * d[0] + a[5] * d[1] + a[6] * d[2]) / s2, (a[8] * d[0] + a[9] * d[1] + a[10] * d[2]) / s2];
        const rot = [a[0] / s, a[1] / s, a[2] / s, a[4] / s, a[5] / s, a[6] / s, a[8] / s, a[9] / s, a[10] / s];
        const mat = it.mat;
        gl.uniformMatrix4fv(g.u.uModel, false, a); gl.uniformMatrix3fv(g.u.uRot, false, rot); gl.uniform3fv(g.u.uCam, camObj);
        gl.uniform1i(g.u.uShape, it.shape.row); gl.uniform1i(g.u.uCount, it.shape.planes);
        gl.uniform3fv(g.u.uTint, mat.tint); gl.uniform3fv(g.u.uTint2, mat.tint2 || mat.tint);
        gl.uniform1f(g.u.uBi, mat.bi || 0); gl.uniform1f(g.u.uIor, mat.ior); gl.uniform1f(g.u.uDisp, mat.disp); gl.uniform1f(g.u.uDensity, mat.density);
        gl.uniform1f(g.u.uEnvGain, mat.gain || 1);
        gl.bindVertexArray(it.shape.v); gl.drawArrays(gl.TRIANGLES, 0, it.shape.n);
      }
      if (dust) {
        const p = prog.dust; gl.useProgram(p.p); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniformMatrix4fv(p.u.uVP, false, vp); gl.uniform1f(p.u.uTime, time); gl.uniform1f(p.u.uScroll, scroll); gl.uniform1f(p.u.uPx, H / 900 * 1.5);
        gl.bindVertexArray(dustVao); gl.drawArrays(gl.POINTS, 0, DUST); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneFb);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      let src = scene, sw = W, sh = H;
      levels.forEach(([a, b], i) => {
        quad(prog.bright, src, a.f, a.w, a.h, (u) => { gl.uniform2f(u.uTexel, 1 / sw, 1 / sh); gl.uniform1f(u.uThr, i ? 0.0 : 1.15); });
        quad(prog.blur, a.t, b.f, b.w, b.h, (u) => gl.uniform2f(u.uDir, 1.3 / a.w, 0));
        quad(prog.blur, b.t, a.f, a.w, a.h, (u) => gl.uniform2f(u.uDir, 0, 1.3 / a.h));
        src = a.t; sw = a.w; sh = a.h;
      });
      const c = prog.comp; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(c.p);
      [[scene, 'uScene'], [levels[0][0].t, 'uB1'], [levels[1][0].t, 'uB2']].forEach(([t, name], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(c.u[name], i); });
      gl.uniform3fv(c.u.uBg, bg); gl.uniform1f(c.u.uDim, dim); gl.uniform1f(c.u.uBloom, bloom); gl.uniform1f(c.u.uAlphaOut, opts.alpha ? 1 : 0);
      gl.uniform2f(c.u.uTexel, 1 / W, 1 / H);
      gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    return { gl, canvas, mesh, shape, update, resize, render, get size() { return [W, H]; } };
  }

  M.Motor = Motor;
})();
