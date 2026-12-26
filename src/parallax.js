import { gsap } from 'gsap'

// Cuánto se queda atrás cada capa al bajar (0 = va con la página, 1 = fija)
const LAG = { '.sky': 0.7, '.letters': 0.5, '.clouds': 0.42, '.mountains': 0.24, '.portrait': 0.1 }

// Desplazamiento máximo con el puntero, en px
const DEPTH = { '.sky': 8, '.letters': 14, '.clouds': 26, '.mountains': 18 }

export function startParallax(hero) {
  const context = gsap.context(() => {
    const timeline = gsap.timeline({
      defaults: { ease: 'none', duration: 1 },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
    })
    for (const [layer, lag] of Object.entries(LAG)) {
      timeline.to(layer, { y: () => hero.offsetHeight * lag }, 0)
    }
  }, hero)

  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return () => context.revert()

  const layers = Object.entries(DEPTH).map(([layer, depth]) => ({
    depth,
    move: gsap.quickTo(hero.querySelector(layer), 'x', { duration: 1.1, ease: 'power3' }),
  }))
  const letters = [...hero.querySelectorAll('.letter')].map((element) => ({
    element,
    lift: gsap.quickTo(element, 'y', { duration: 0.9, ease: 'power3' }),
  }))

  const onMove = (event) => {
    const x = event.clientX / window.innerWidth
    for (const { depth, move } of layers) move((0.5 - x) * 2 * depth)
    // La letra más cercana al puntero asoma un poco más tras las montañas
    letters.forEach(({ lift }, index) => {
      const distance = x * 4 - (index + 0.5)
      lift(-22 * Math.exp(-distance * distance * 1.6))
    })
  }
  const onLeave = () => {
    for (const { move } of layers) move(0)
    for (const { lift } of letters) lift(0)
  }

  hero.addEventListener('pointermove', onMove, { passive: true })
  hero.addEventListener('pointerleave', onLeave)

  return () => {
    hero.removeEventListener('pointermove', onMove)
    hero.removeEventListener('pointerleave', onLeave)
    gsap.set([...Object.keys(DEPTH).map((layer) => hero.querySelector(layer)), ...letters.map(({ element }) => element)], { clearProps: 'x,y' })
    context.revert()
  }
}
