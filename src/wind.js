import { gsap } from 'gsap'
import {
  CustomBlending,
  LinearFilter,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  WebGLRenderer,
} from 'three'

const MAX_PIXELS = 3.4e6

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  uniform float time;
  uniform float strength;
  uniform float aspect;
  uniform vec2 fade;
  uniform vec2 pointer;
  uniform vec2 push;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    float x = vUv.x * aspect;
    float height = smoothstep(0.04, 0.85, vUv.y);

    // Ráfagas anchas que cruzan de izquierda a derecha, como las nubes
    float gust = smoothstep(0.35, 0.95, noise(vec2(x * 1.3 - time * 0.45, time * 0.07)));
    float sway = sin(x * 3.2 - time * 1.15) * 0.45;
    // Cada flor cabecea a su ritmo
    float own = (noise(vec2(x * 7.0, vUv.y * 6.0 + time * 0.55)) - 0.5) * 1.5;
    float flutter = sin(time * 4.2 + x * 16.0) * 0.18 * gust;

    vec2 bend;
    bend.x = height * strength * (sway + own + gust * 1.5 + flutter);
    bend.y = -abs(bend.x) * 0.3 * height;

    vec2 away = (vUv - pointer) * vec2(aspect, 1.0);
    bend += push * exp(-dot(away, away) * 26.0) * height;

    // Margen lateral para que el vaivén no estire los bordes
    vec2 at = vec2(mix(0.014, 0.986, vUv.x), vUv.y) - bend;
    vec4 color = texture2D(map, at);
    color.rgb *= 1.0 + gust * 0.1 * height;
    gl_FragColor = color * smoothstep(fade.x, fade.y, vUv.y);
  }
`

async function createLayer(image, { strength, fade, lag }) {
  // Copia suelta (sale de la caché): la del DOM mide lo que ocupa en pantalla, no su tamaño real
  const source = new Image()
  source.src = image.currentSrc
  await source.decode()
  const texture = new Texture(source)
  texture.premultiplyAlpha = true
  texture.generateMipmaps = false
  texture.minFilter = LinearFilter
  texture.needsUpdate = true

  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    uniforms: {
      map: { value: texture },
      time: { value: 0 },
      strength: { value: strength },
      aspect: { value: source.naturalWidth / source.naturalHeight },
      fade: { value: new Vector2(...fade) },
      pointer: { value: new Vector2(-9, -9) },
      push: { value: new Vector2() },
    },
  })
  const mesh = new Mesh(new PlaneGeometry(1, 1), material)
  mesh.frustumCulled = false
  return { image, texture, material, mesh, lag }
}

export async function startWind(hero, scene) {
  const holder = hero.querySelector('.flowers')
  const canvas = document.createElement('canvas')
  canvas.className = 'wind'
  canvas.setAttribute('aria-hidden', 'true')
  holder.append(canvas)
  const layers = await Promise.all([
    createLayer(hero.querySelector('.field'), { strength: 0.006, fade: [0.04, 0.28], lag: 0.1 }),
    createLayer(hero.querySelector('.stems'), { strength: 0.011, fade: [0.12, 0.4], lag: 0 }),
  ])

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' })
  const world = new Scene()
  const camera = new OrthographicCamera(0, 1, 0, -1, -1, 1)
  layers.forEach(({ mesh }, index) => {
    mesh.renderOrder = index
    world.add(mesh)
  })

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = holder
    const ratio = Math.min(window.devicePixelRatio, 2, Math.sqrt(MAX_PIXELS / (width * height)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    camera.right = width
    camera.bottom = -height
    camera.updateProjectionMatrix()
    for (const layer of layers) {
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = layer.image
      layer.box = { x: offsetLeft, y: offsetTop, width: offsetWidth, height: offsetHeight }
      layer.mesh.scale.set(offsetWidth, offsetHeight, 1)
    }
  }

  const pointer = { x: 0, y: 0, vx: 0, vy: 0, seen: false }
  const onMove = (event) => {
    if (pointer.seen) {
      pointer.vx += (event.clientX - pointer.x) * 0.0011
      pointer.vy += (event.clientY - pointer.y) * 0.0006
    }
    pointer.x = event.clientX
    pointer.y = event.clientY
    pointer.seen = true
  }

  let elapsed = 0
  const draw = () => {
    const scrolled = Math.max(0, window.scrollY)
    const bounds = holder.getBoundingClientRect()
    for (const { box, lag, mesh, material } of layers) {
      const y = box.y + scrolled * lag
      mesh.position.set(box.x + box.width / 2, -(y + box.height / 2), 0)
      const { time, pointer: at, push } = material.uniforms
      time.value = elapsed
      at.value.set((pointer.x - bounds.left - box.x) / box.width, 1 - (pointer.y - bounds.top - y) / box.height)
      push.value.set(gsap.utils.clamp(-0.05, 0.05, pointer.vx), gsap.utils.clamp(-0.02, 0.02, -pointer.vy))
    }
    renderer.render(world, camera)
  }

  const tick = (_, delta) => {
    if (scene.paused || !scene.visible) return
    const dt = Math.min(delta, 50) / 1000
    elapsed += dt
    // El empujón del puntero se disipa solo
    const decay = Math.exp(-dt * 3.2)
    pointer.vx *= decay
    pointer.vy *= decay
    draw()
  }

  const observer = new ResizeObserver(() => {
    resize()
    draw()
  })
  const onLost = (event) => {
    event.preventDefault()
    hero.classList.remove('wind-ready')
  }
  const onRestored = () => hero.classList.add('wind-ready')

  resize()
  // Sube cada textura en su propio fotograma para no bloquear la página
  for (const { texture } of layers) {
    await new Promise(requestAnimationFrame)
    renderer.initTexture(texture)
  }
  await renderer.compileAsync(world, camera)
  draw()
  hero.classList.add('wind-ready')
  observer.observe(holder)
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)
  window.addEventListener('pointermove', onMove, { passive: true })
  gsap.ticker.add(tick)

  return () => {
    gsap.ticker.remove(tick)
    observer.disconnect()
    canvas.removeEventListener('webglcontextlost', onLost)
    canvas.removeEventListener('webglcontextrestored', onRestored)
    window.removeEventListener('pointermove', onMove)
    hero.classList.remove('wind-ready')
    for (const { texture, material, mesh } of layers) {
      texture.dispose()
      material.dispose()
      mesh.geometry.dispose()
    }
    renderer.dispose()
    canvas.remove()
  }
}
