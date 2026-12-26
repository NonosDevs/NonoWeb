import { gsap } from 'gsap'

// Zonas de vuelo: x en fracción del ancho, y en px del lienzo de 1440
const BEES = [
  { selector: '.bee-a', home: [0.28, 405], area: [0.08, 0.58, 250, 640], facing: 1, entry: -0.2 },
  { selector: '.bee-b', home: [0.784, 535], area: [0.44, 0.92, 260, 760], facing: -1, entry: 1.2 },
]
const BEES_PORTRAIT = [
  { home: [0.24, 470], area: [0.16, 0.8, 240, 660] },
  { home: [0.76, 640], area: [0.2, 0.84, 330, 780] },
]
const portrait = window.matchMedia('(max-aspect-ratio: 11/10)')
const random = gsap.utils.random
const clamp = gsap.utils.clamp

export function startBees(hero, scene) {
  let width = hero.clientWidth
  let unit = hero.offsetHeight / 1661
  const pointer = { x: -1e4, y: -1e4 }

  const bees = BEES.map((config, index) => {
    const element = hero.querySelector(config.selector)
    const bee = {
      element,
      art: element.firstElementChild,
      config,
      get plan() {
        return portrait.matches ? BEES_PORTRAIT[index] : config
      },
      vx: 0,
      vy: 0,
      wait: 0,
      seed: index * 40,
      turn: { scaleX: -config.facing },
      loop: { angle: 0 },
      facing: config.facing,
    }
    // Entra volando desde fuera hasta su sitio en el diseño
    bee.x = config.entry * width
    bee.y = bee.plan.home[1] * unit - 120
    bee.goal = { x: bee.plan.home[0], y: bee.plan.home[1] }
    bee.wait = 3.5
    return bee
  })

  const otherBee = (bee) => bees[bees.length - 1 - bees.indexOf(bee)]

  const newGoal = (bee) => {
    const [x0, x1, y0, y1] = bee.plan.area
    const other = otherBee(bee).goal
    const distance = (goal) => Math.hypot((goal.x - other.x) * width, (goal.y - other.y) * unit)
    // De varios sitios al azar, el más alejado de donde va la otra
    const options = Array.from({ length: 5 }, () => ({ x: random(x0, x1), y: random(y0, y1) }))
    bee.goal = options.reduce((best, goal) => (distance(goal) > distance(best) ? goal : best))
    bee.wait = random(2.2, 5)
  }

  const face = (bee, facing) => {
    if (bee.facing === facing) return
    bee.facing = facing
    gsap.to(bee.turn, { scaleX: -facing, duration: 0.35, ease: 'power2.inOut', overwrite: true })
  }

  const spin = (bee) => {
    if (gsap.isTweening(bee.loop)) return
    gsap.fromTo(bee.loop, { angle: 0 }, { angle: -360 * bee.facing, duration: 0.9, ease: 'power2.inOut' })
  }

  const tick = (time, delta) => {
    if (scene.paused || !scene.visible) return
    const dt = Math.min(delta, 50) / 1000
    const scrolled = Math.max(0, window.scrollY)

    for (const bee of bees) {
      bee.wait -= dt
      if (bee.wait < 0) newGoal(bee)

      const goalX = bee.goal.x * width
      const goalY = bee.goal.y * unit + scrolled * 0.45
      const dx = bee.x - pointer.x
      const dy = bee.y - pointer.y - scrolled
      const near = Math.hypot(dx, dy)
      const reach = 170 * unit + 40
      if (near < reach) {
        // Se aparta del puntero, más cuanto más cerca
        const push = (1 - near / reach) * 2600
        bee.vx += (dx / (near || 1)) * push * dt
        bee.vy += (dy / (near || 1)) * push * dt
      }

      // Y mantiene distancia con la otra
      const other = otherBee(bee)
      const gapX = bee.x - other.x
      const gapY = bee.y - other.y
      const gap = Math.hypot(gapX, gapY)
      const space = bee.size * 1.15
      if (gap < space) {
        const push = (1 - gap / space) * 5000
        bee.vx += (gapX / (gap || 1)) * push * dt
        bee.vy += (gapY / (gap || 1)) * push * dt
      }

      bee.vx += ((goalX - bee.x) * 2.2 - bee.vx * 2.6) * dt
      bee.vy += ((goalY - bee.y) * 2.6 - bee.vy * 3) * dt
      bee.x += bee.vx * dt
      bee.y += bee.vy * dt

      if (Math.abs(bee.vx) > 45) face(bee, Math.sign(bee.vx))

      const t = time + bee.seed
      const hoverX = (Math.sin(t * 1.9) + Math.sin(t * 3.1) * 0.5) * 7 * unit
      const hoverY = (Math.sin(t * 2.7) + Math.sin(t * 4.3) * 0.4) * 9 * unit
      const tilt = clamp(-16, 16, bee.vx * 0.05) + Math.sin(t * 2.3) * 2.5 + bee.loop.angle
      const loopLift = Math.sin((Math.abs(bee.loop.angle) / 360) * Math.PI) * -70 * unit

      bee.element.style.transform = `translate3d(${bee.x + hoverX}px, ${bee.y + hoverY + loopLift}px, 0) rotate(${tilt}deg)`
      bee.art.style.transform = `scaleX(${bee.turn.scaleX})`
    }
  }

  const measure = () => {
    width = hero.clientWidth
    unit = hero.offsetHeight / 1661
    for (const bee of bees) bee.size = bee.element.offsetWidth
  }
  measure()
  const onMove = (event) => {
    if (event.pointerType === 'touch') return
    pointer.x = event.clientX
    pointer.y = event.clientY
  }
  const onLeave = () => {
    pointer.x = pointer.y = -1e4
  }
  const onDown = (event) => {
    // Basta con pulsar cerca: la abeja ya se está apartando
    if (scene.paused) return
    for (const bee of bees) {
      const box = bee.element.getBoundingClientRect()
      const distance = Math.hypot(event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2))
      if (distance < bee.size * 0.75) spin(bee)
    }
  }

  const observer = new ResizeObserver(measure)
  observer.observe(hero)
  window.addEventListener('pointermove', onMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  hero.addEventListener('pointerdown', onDown)
  gsap.ticker.add(tick)

  return () => {
    gsap.ticker.remove(tick)
    observer.disconnect()
    window.removeEventListener('pointermove', onMove)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    hero.removeEventListener('pointerdown', onDown)
    for (const { element, art, turn, loop } of bees) {
      gsap.killTweensOf([turn, loop])
      element.style.transform = art.style.transform = ''
    }
  }
}
