import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

/*
 * A live cumulus sky, drawn by a small WebGL shader: a rich blue sky fading paler toward the horizon,
 * clouds shaped by warped fractal noise and lit from above (white tops, soft blue-grey undersides).
 * A bank of cloud sits low, a few puffs float high, and the middle stays clear for the headline.
 * It drifts slowly; it renders at reduced resolution, pauses offscreen and in hidden tabs, and draws a
 * single still frame under reduced motion. Without WebGL the section's CSS gradient shows instead.
 */

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`

const FRAG = `precision mediump float;
uniform vec2 uRes;uniform float uTime;uniform float uClear;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm4(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<4;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<6;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
float field(vec2 p,vec2 uv){
  vec2 q=p*vec2(1.5,2.2)+vec2(uTime*.008,0.);
  float shape=fbm4(q*.8+vec2(3.1,7.7));
  float n=.7*shape+.3*fbm4(q*3.2+shape*1.3);
  float bank=smoothstep(.5,0.,uv.y);
  float side=(smoothstep(.3,0.,uv.x)+smoothstep(.7,1.,uv.x))*mix(.3,1.,uClear);
  float cov=.14+.62*bank+.18*side+.2*uClear*smoothstep(.7,1.,uv.y);
  cov-=uClear*.55*exp(-pow(uv.x-.5,2.)/.07-pow(uv.y-.56,2.)/.05);
  return n-(1.-cov)*.62-.2;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float asp=uRes.x/uRes.y;
  vec2 p=vec2(uv.x*asp,uv.y);
  vec3 top=vec3(.07,.32,.71),bot=vec3(.5,.73,.93);
  vec3 col=mix(bot,top,pow(uv.y,.7));
  // Treat the cloud field as a height map: domed puffs lit from the upper left
  float e=3./uRes.y;
  float f=field(p,uv);
  float fx=field(p+vec2(e,0.),uv+vec2(e/asp,0.));
  float fy=field(p+vec2(0.,e),uv+vec2(0.,e));
  float h=sqrt(max(f,0.)),hx=sqrt(max(fx,0.)),hy=sqrt(max(fy,0.));
  vec3 nrm=normalize(vec3(-(hx-h)/e*.03,-(hy-h)/e*.03,1.));
  vec3 L=normalize(vec3(-.4,.8,.45));
  float dif=clamp(dot(nrm,L),0.,1.);
  float d=smoothstep(0.,.035,f);
  float rim=smoothstep(.035,0.,f)*d;
  vec3 shadow=mix(vec3(.62,.69,.8),vec3(.74,.8,.9),uv.y);
  vec3 cloud=mix(shadow,vec3(1.,.99,.97),smoothstep(.15,.95,dif));
  cloud+=rim*.18;
  cloud=mix(cloud,col,.18*uv.y);
  col=mix(col,cloud,d);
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

    // Half resolution is plenty for soft clouds and keeps the shader cheap
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const scale = Math.min(window.devicePixelRatio || 1, 2) * 0.5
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
      if (now - last < 40) return // about 24 fps: the drift is slow, more frames buy nothing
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
