import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { startBees } from './bees.js'
import { startParallax } from './parallax.js'

gsap.registerPlugin(ScrollTrigger)

const root = document.documentElement
const hero = document.querySelector('.hero')
const button = document.querySelector('.motion')

// Estado compartido por los bucles: lo leen bees.js y wind.js en cada fotograma
const scene = { paused: false, visible: true }

new IntersectionObserver(([entry]) => {
  scene.visible = entry.isIntersecting
}).observe(hero)

function setPaused(paused) {
  scene.paused = paused
  root.classList.toggle('paused', paused)
  button.setAttribute('aria-pressed', String(paused))
}

gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  const onClick = () => setPaused(!scene.paused)
  button.hidden = false
  button.addEventListener('click', onClick)

  const stopParallax = startParallax(hero)
  const stopBees = startBees(hero, scene)

  // Three.js llega después de pintar la página; mientras, se ven las imágenes
  let stopWind
  let cancelled = false
  const loadWind = async () => {
    try {
      const { startWind } = await import('./wind.js')
      if (!cancelled) stopWind = await startWind(hero, scene)
      if (cancelled) stopWind?.()
    } catch (error) {
      console.warn('Viento desactivado: se mantienen las imágenes fijas.', error)
    }
  }
  const idle = window.requestIdleCallback ?? ((callback) => setTimeout(callback, 200))
  if (document.readyState === 'complete') idle(loadWind)
  else window.addEventListener('load', () => idle(loadWind), { once: true })

  return () => {
    cancelled = true
    stopParallax()
    stopBees()
    stopWind?.()
    setPaused(false)
    button.hidden = true
    button.removeEventListener('click', onClick)
  }
})
