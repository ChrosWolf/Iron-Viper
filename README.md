# IRON VIPER — Run & Gun 2D

Shooter arcade 2D de desplazamiento lateral en HTML5 Canvas, inspirado en los clásicos Run & Gun y diseñado para **speedrunning competitivo**.

🌐 **Jugar en vivo:** https://iron-viper-game.pages.dev

## Historia

> Un ingeniero descubre que el **Proyecto TITAN-X**, creado por el gobierno, es en realidad un plan para controlar a la población. Tras ser traicionado y expulsado, regresa años después bajo la identidad de **IRON VIPER**, decidido a utilizar su propio proyecto para derrocar al gobierno corrupto. Para lograrlo, deberá infiltrarse en cuatro sectores estratégicos, destruir los nodos de energía de la **Ciudadela Titan** y liberar a sus antiguos compañeros. Su objetivo: recuperar la libertad de las ciudades y consumar su venganza.

## Capturas de pantalla

### Combate en acción, Parry estilo ULTRAKILL y HUD de Speedrun
![Combate en acción con Parry y HUD de Speedrun](assets/screenshots/gameplay.png)

### Pantalla de título y Leaderboard global en tiempo real
![Pantalla de título y Leaderboard global](assets/screenshots/title.png)

### Panel desplegable de configuración y remapeo de teclas
![Panel desplegable de configuración](assets/screenshots/settings.png)

## Características principales

- **Campaña de 5 Misiones**: Despliegue completo desde el *Perímetro Exterior* hasta la *Ciudadela Titan*, con sub-jefes intermedios, jefes de sector, barriles explosivos, checkpoints y aliados rescatables.
- **Arsenal de 4 Armas**: Pistola Blaster rápida (`[1]`), Escopeta (`[2]`), Rifle de Plasma perforante (`[3]`) y Lanzacohetes explosivo (`[4]`).
- **Parry estilo ULTRAKILL (`F` / Clic derecho / `B` / `LT`)**: Refleja proyectiles enemigos supercargados hacia la mira, potencia tus propios disparos (*Projectile Boost*) o contraataca cuerpo a cuerpo con *hitstop*, curación (+20 HP) y reinicio de cooldown al acertar.
- **3 Modos de Juego**:
  - **Normal**: Campaña completa de 100 HP con checkpoints.
  - **Hardcore**: 60 HP, sin checkpoints, enemigos +25% letales, menos suministros, inicio con escopeta y desbloqueo de todas las armas por 10s al liberar aliados.
  - **Boss Rush**: Los 5 jefes de sector consecutivos contra reloj.
- **Herramientas de Speedrun & Leaderboard Global**:
  - Cronómetro integrado por misión y campaña total, comparación con récord personal (PB), *splits* en vivo, seguimiento *No-Hit* y monitor opcional de FPS (`F9`).
  - Ranking global respaldado por **Supabase** (Edge Function de validación, protección de alias mediante token local y consulta exacta de tu puesto).
- **Personalización y Accesibilidad**:
  - Selector de idioma en vivo (**Español / Inglés**).
  - Menú desplegable **Config**: volumen independiente de música (BGM) y efectos (SFX), remapeo de teclas, filtro retro CRT, vibración de cámara, partículas, auto-disparo continuo y pantalla completa.
  - Compatible con **teclado + ratón**, **mando / Gamepad** y **controles táctiles virtuales**.

## Controles por defecto

| Acción | Teclado / Ratón | Gamepad |
|---|---|---|
| Mover / Agachar | `A` `D` / `S` (o flechas) | Stick Izq. / Cruceta |
| Saltar / Bajar plataforma | `W` / `Espacio` (`S + Espacio`) | `A` |
| Apuntar y Disparar | Ratón + `Clic Izq.` o `J` | Stick Der. + `X` / `RT` |
| Parry | `F` o `Clic Der.` | `B` / `LT` |
| Cambiar Arma | `1`–`4`, `Q`/`E`, Rueda | `LB` / `RB` |
| Pausa / Reiniciar nivel / Reset Run | `P` (`Esc`) / `R` / `T` | `Start` |
| Silenciar / Monitor FPS | `M` / `F9` | — |

## Stack técnico

- **Frontend**: HTML5 Canvas, CSS3 y JavaScript modular sin dependencias externas (`game.js`, `level.js`, `weapons.js`, `audio.js`, `assets.js`, `settings.js`, `i18n.js`, `leaderboard.js`).
- **Backend & Hosting**: Cloudflare Pages + Supabase Postgres, RPC (`get_pilot_rank`) y Edge Function (`submit-run`).
## Créditos

- **Desarrollo y Banda Sonora:** **Chroswolf** ([GitHub](https://github.com/ChrosWolf))
- **Sprites y Fondos Pixel-Art:** Luis Zuno (`@ansimuz`, colección *Warped* — CC0 1.0)
- **Detalle completo y esquema SQL:** [CREDITS.md](CREDITS.md) · [supabase_schema.sql](supabase_schema.sql)
