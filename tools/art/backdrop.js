// Fundo: espaço com nebulosa e o planeta visto da órbita.
import { canvas } from './kit.js';

const NOISE = `
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;

function run(w, h, body) {
  const c = canvas(w, h), gl = c.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true });
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,0,1);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;out vec4 o;uniform vec2 R;${NOISE}\nvoid main(){vec2 uv=gl_FragCoord.xy/R;vec2 q=(gl_FragCoord.xy-.5*R)/R.y;${body}}`));
  gl.linkProgram(p); gl.useProgram(p);
  gl.uniform2f(gl.getUniformLocation(p, 'R'), w, h);
  gl.viewport(0, 0, w, h);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const out = canvas(w, h);
  out.getContext('2d').drawImage(c, 0, 0);
  return out;
}

export const space = () => run(1920, 1080, `
  float a=fbm(vec3(q*2.2,1.)),b=fbm(vec3(q*3.1+a*1.4,4.));
  float d=smoothstep(.42,.86,b)*smoothstep(1.1,.1,length(q-vec2(.35,.2)));
  vec3 c=vec3(.008,.012,.028);
  c+=vec3(.02,.13,.16)*d*1.5+vec3(.10,.035,.17)*smoothstep(.45,.9,a)*.55;
  c*=.75+.5*fbm(vec3(q*9.,2.));
  for(int l=0;l<3;l++){float s=l==0?210.:l==1?120.:52.;vec2 g=q*s,i=floor(g),f=fract(g)-.5;float r=h(i+float(l)*17.);
    if(r>.955){vec2 of=vec2(h(i+3.),h(i+9.))-.5;float k=length(f-of*.6);float m=(r-.955)/.045;
      c+=mix(vec3(.6,.8,1.),vec3(1.,.85,.65),h(i+5.))*smoothstep(l==2?.09:.16,.0,k)*(.25+m*(l==2?1.:.7));}}
  o=vec4(c,1.);`);

export const planet = () => run(1600, 1600, `
  float r=length(q)/.44;vec4 hz;{vec3 L0=normalize(vec3(-.55,.62,.38));float g=exp(-max(0.,r-1.)*17.)*smoothstep(-.5,.7,dot(normalize(q),normalize(L0.xy)));hz=vec4(vec3(.10,.72,.70)*g*.8,g*.35)*smoothstep(1.136,1.0,r);}
  vec3 L=normalize(vec3(-.55,.62,.38));
  if(r<1.){vec3 n=vec3(q/.44,sqrt(1.-r*r));vec3 p=n*2.3+vec3(3.,1.,0.);
    float land=fbm(p*1.25),m=smoothstep(.49,.56,land),det=fbm(p*7.);
    vec3 sea=mix(vec3(.01,.07,.12),vec3(.02,.17,.22),fbm(p*3.));
    vec3 ter=mix(vec3(.10,.17,.17),vec3(.33,.31,.27),smoothstep(.35,.7,det));
    vec3 c=mix(sea,ter,m);
    float cl=smoothstep(.5,.78,fbm(vec3(p.x*1.8,p.y*4.2,p.z*1.8)+fbm(p*2.)*1.6));
    float d=dot(n,L),li=smoothstep(-.12,.9,d);
    c=mix(c,vec3(.72,.86,.9),cl*.82)*li*1.25;
    float city=smoothstep(.74,.9,fbm(p*22.))*m*(1.-cl)*smoothstep(.12,-.18,d);
    c+=vec3(1.,.62,.25)*city*.95;
    float fr=pow(1.-n.z,2.6);
    c+=vec3(.12,.75,.72)*fr*(.12+li*1.1);
    float aa=smoothstep(1.,.994,r);o=mix(hz,vec4(c,1.),aa);
  }else{o=hz;}`);
