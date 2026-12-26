# PORTFOLIO-WEB

Portafolio de Nono. Header y hero del portafolio, hechos con Vite, GSAP y Three.js.

```
npm install
npm run dev      # desarrollo
npm run build    # genera dist/
npm run preview  # sirve dist/
```

## Dónde está cada cosa

- `index.html`: contenido, SEO y datos estructurados.
- `src/style.css`: escena, tamaños y animación de nubes, letras y alas. `--u` equivale a 1 px del lienzo de 1440.
- `src/parallax.js`: profundidad con el scroll y el puntero.
- `src/bees.js`: vuelo de las abejas. Huyen del puntero y giran al pulsarlas.
- `src/wind.js`: viento en los girasoles (Three.js, se carga después de pintar la página).
- `vercel.json`: cabeceras de seguridad y caché.

## Despliegue en Vercel

Vercel detecta Vite y no hay que configurar nada. `canonical`, Open Graph, `sitemap.xml` y `robots.txt` usan el dominio de producción del proyecto. Para fijar otro, define `SITE_URL` (por ejemplo `https://midominio.com`).

## Créditos

Tipografía Lexend, licencia SIL OFL 1.1.
