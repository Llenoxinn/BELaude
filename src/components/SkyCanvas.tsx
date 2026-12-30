import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

/*
 * A live cumulus sky, drawn by a small WebGL shader: a rich blue sky fading paler toward the horizon,
 * and clouds ray-marched through 3D noise with a short march toward the sun, so they shade themselves
 * (white tops, blue-grey bases) and fray at the edges like real cumulus.
 * A bank of cloud sits low, a few puffs float high, and the middle stays clear for the headline.
 * It drifts slowly; it renders at reduced resolution, pauses offscreen and in hidden tabs, and draws a
 * single still frame under reduced motion. Without WebGL the section's CSS gradient shows instead.
 */

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`

const FRAG = `precision highp float;
uniform vec2 uRes;uniform float uTime;uniform float uClear;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float shape(vec3 q){return .55*n3(q)+.28*n3(q*2.03+1.7)+.17*n3(q*4.01+3.1);}
float detail(vec3 q){return .6*n3(q*9.+.5)+.4*n3(q*18.3+2.2);}
// Where clouds may form: scattered fair-weather puffs over the whole sky, thicker toward the horizon,
// thinned a little behind the headline
float cover(vec2 uv){
  float c=.2+.26*smoothstep(.45,0.,uv.y)+.04*smoothstep(.6,1.,uv.y);
  return c-uClear*.22*exp(-pow(uv.x-.5,2.)/.05-pow(uv.y-.56,2.)/.03);
}
// Density in a slab: x,y on screen, z the depth through the cloud layer (0..1)
float dens(vec3 p,float c){
  // Wider than tall, like fair-weather cumulus seen from the ground
  vec3 q=vec3(p.x*4.6+uTime*.012,p.y*7.4,p.z*1.6);
  float zf=1.-pow(abs(p.z-.5)*2.,4.);
  float d=shape(q)*zf-(1.-c)*.6-.06;
  if(d<-.05)return 0.;
  d-=.22*detail(q)*(1.-smoothstep(0.,.18,d));
  return clamp(d*14.,0.,1.);
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float asp=uRes.x/uRes.y;
  vec2 p=vec2(uv.x*asp,uv.y);
  vec3 top=vec3(.07,.32,.71),bot=vec3(.5,.73,.93);
  vec3 sky=mix(bot,top,pow(uv.y,.7));
  float c=cover(uv);
  vec3 L=normalize(vec3(-.25,.9,.35));
  vec3 acc=vec3(0.);float T=1.;
  const int N=14;
  float jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); // breaks up slice banding
  for(int i=0;i<N;i++){
    float z=(float(i)+jit)/float(N);
    float d=dens(vec3(p,z),c);
    if(d>.001){
      // March toward the sun to see how much cloud shades this point
      float sh=0.;
      for(int j=1;j<=3;j++){vec3 lp=vec3(p,z)+L*.013*float(j);sh+=dens(lp,cover(vec2(lp.x/asp,lp.y)));}
      float lit=exp(-sh*.6);
      float powder=1.-exp(-d*3.);
      vec3 amb=mix(vec3(.66,.72,.83),vec3(.78,.84,.93),uv.y);
      vec3 col=mix(amb,vec3(1.,.985,.96),lit*mix(.6,1.,powder));
      float a=d*.55;
      acc+=T*a*col;T*=1.-a;
      if(T<.02)break;
    }
  }
  vec3 col=sky*T+acc;
  col=mix(col,vec3(.988,.988,.98),smoothstep(.14,0.,uv.y));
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
    gl.uniform1f(gl.getUniformLocation(prog, 'uClear'), clearCenter ? 1 : 0)

    // About a third of full resolution: clouds are soft, and the volume march is the costly part
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const scale = Math.min(window.devicePixelRatio || 1, 2) * 0.45
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uRes, canvas.width, canvas.height)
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
