import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

/*
 * A live cumulus sky, drawn by a small WebGL shader: a rich blue sky fading paler toward the horizon,
 * and fair-weather cumulus: each cloud a cluster of spheres on a flat base, roughened by 3D noise into
 * cauliflower edges, ray-marched with a short march toward the sun (white tops, blue-grey bases).
 * Big puffs float higher, small ones line the horizon.
 * A bank of cloud sits low, a few puffs float high, and the middle stays clear for the headline.
 * It drifts slowly; it renders at reduced resolution, pauses offscreen and in hidden tabs, and draws a
 * single still frame under reduced motion. Without WebGL the section's CSS gradient shows instead.
 */

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`

const FRAG = `precision highp float;
uniform vec2 uRes;uniform float uTime;uniform float uClear;uniform float uUnit;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*n3(p)+.3*n3(p*2.1+1.3)+.2*n3(p*4.3+2.7);}
float gy; // this pixel's height in the section, 0 at the bottom
// How likely a cloud is here. Like a 90s textbook cover: clear deep blue up top for the title, clouds
// from the middle down, thickening toward the horizon
float cover(vec2 uv){
  // Short header bands: a low line of puffs along the bottom edge only, clear behind the title
  if(uClear<.5)return .55*smoothstep(.55,.05,uv.y);
  float c=.62*smoothstep(.82,.4,uv.y)+.25*smoothstep(.3,0.,uv.y)+.1;
  return c-1.1*exp(-pow(uv.x-.5,2.)/.07-pow(uv.y-.66,2.)/.05);
}
// One layer of cumulus: each grid cell may hold a cloud made of five overlapping spheres on a flat base
float layer(vec3 P,vec2 cs,float sz,float seed){
  vec2 g=floor(P.xy/cs);float d=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 cell=g+vec2(float(i),float(j));
    vec2 cc=(cell+.5)*cs;
    if(h1(cell+seed*7.1)>cover(cc*uUnit/uRes))continue;
    float s=sz*(.65+.7*h1(cell+seed));
    vec2 base=(cell+vec2(.1+.8*h1(cell+seed*3.3),.1+.7*h1(cell+seed*5.7)))*cs;
    float w=.75+.6*h1(cell+seed*2.9); // some clouds long and low, some tall and round
    float dc=0.;
    for(int k=0;k<5;k++){
      float fk=float(k)-2.;
      float r=s*(.62-.13*abs(fk))*(.8+.4*h1(cell+fk+seed));
      vec3 sc=vec3(base.x+fk*.38*s*w,base.y+r*.75+(fk==0.?.18*s/w:0.),0.);
      dc=max(dc,1.-length((P-sc)*vec3(1.,1.,1.4))/r);
    }
    d=max(d,dc*smoothstep(base.y-.01*s,base.y+.12*s,P.y));
  }
  return d;
}
float dens(vec3 P){
  vec3 Q=P+vec3(uTime*.008,0.,0.);
  // Big puffs mid-sky, medium lower, small ones crowding the horizon
  float big=uClear>.5?smoothstep(.3,.45,gy):0.;
  float mid=uClear>.5?smoothstep(.12,.25,gy)*smoothstep(.62,.45,gy):1.;
  float d=max(max(layer(Q,vec2(.42,.24),.1,1.)*big,
                  layer(Q+vec3(.13,.07,0.),vec2(.26,.13),.058,4.)*mid),
              layer(Q,vec2(.15,.06),.03,9.)*smoothstep(.38,.2,gy));
  if(d<=0.)return 0.;
  // Cauliflower surface: noise eats into the edge, less so in the core
  d+=.42*(fbm(Q*vec3(26.,26.,26.)+vec3(0.,0.,uTime*.02))-.55);
  return clamp(d*5.,0.,1.);
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  gy=uv.y;
  // One world unit is 900 CSS pixels, so clouds keep their size in tall heroes and short bands alike
  vec2 p=gl_FragCoord.xy/uUnit;
  vec3 top=vec3(.07,.32,.71),bot=vec3(.52,.74,.93);
  vec3 col=mix(bot,top,pow(uv.y,.7));
  vec3 L=normalize(vec3(-.35,.85,.4));
  vec3 acc=vec3(0.);float T=1.;
  const int N=18;
  for(int i=0;i<N;i++){
    float z=-.12+.24*(float(i)+.5)/float(N);
    vec3 P=vec3(p,z);
    float d=dens(P);
    if(d>.002){
      float sh=0.;
      for(int j=1;j<=4;j++)sh+=dens(P+L*.014*float(j));
      float lit=exp(-sh*.75);
      vec3 shade=mix(vec3(.56,.64,.78),vec3(.7,.77,.88),uv.y);
      vec3 c=mix(shade,vec3(1.,.985,.955),lit);
      float a=1.-exp(-d*2.2);
      acc+=T*a*c;T*=1.-a;
      if(T<.02)break;
    }
  }
  col=col*T+acc;
  col=mix(col,vec3(.96,.975,.99),.65*smoothstep(.38,0.,uv.y)); // white haze at the horizon
  col=mix(col,vec3(.988,.988,.98),smoothstep(.12,0.,uv.y));
  gl_FragColor=vec4(col,1.);
}`

export function SkyCanvas({ clearCenter = true, className }: { clearCenter?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas?.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false })
    if (!canvas || !gl) return
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const uRes = gl.getUniformLocation(prog, 'uRes')
    const uTime = gl.getUniformLocation(prog, 'uTime')
    const uUnit = gl.getUniformLocation(prog, 'uUnit')
    gl.uniform1f(gl.getUniformLocation(prog, 'uClear'), clearCenter ? 1 : 0)

    // About a third of full resolution: clouds are soft, and the volume march is the costly part
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const scale = Math.min(window.devicePixelRatio || 1, 2) * 0.45
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uRes, canvas.width, canvas.height)
      gl.uniform1f(uUnit, 900 * (canvas.width / Math.max(1, width)))
    }
    const draw = (t: number) => {
      gl.uniform1f(uTime, t)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const reduce =
      document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now() - 40000 // start mid-drift so the first frame is already composed
    let raf = 0
    let visible = true
    let last = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 66) return // about 15 fps: the drift is slow, more frames buy nothing
      last = now
      draw((now - start) / 1000)
    }
    const run = () => {
      cancelAnimationFrame(raf)
      if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(loop)
    }

    resize()
    draw((performance.now() - start) / 1000)
    const ro = new ResizeObserver(() => {
      resize()
      draw((performance.now() - start) / 1000)
    })
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      run()
    })
    io.observe(canvas)
    document.addEventListener('visibilitychange', run)
    run()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', run)
    }
  }, [clearCenter])

  return <canvas ref={ref} aria-hidden className={cn('pointer-events-none absolute inset-0 size-full', className)} />
}
