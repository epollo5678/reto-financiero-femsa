# Guía de diseño de LedgerGraph (estilo apple.com, fondo blanco)

Referencia: las páginas de producto de apple.com (iPhone, MacBook Pro, "Compare"). Mucho blanco, titulares grandes en
sans semibold, mosaicos gris claro con esquinas muy redondeadas, cifras enormes, un solo color de acción y poco texto.
La app es para auditores internos de FEMSA: debe verse **profesional, legible y caro**, nunca "hecho por IA".

## 1. Principios
1. **Fondo blanco** (`bg-white`); secciones o mosaicos en gris Apple (`bg-gris-fondo` = #f5f5f7, clase `tile`).
2. **Una idea por bloque.** Titular corto + cifra grande + máximo una línea de apoyo. Si un texto explica cómo leer algo,
   bórralo o redúcelo a 6 palabras. Nada de párrafos.
3. **Legibilidad primero:** texto de cuerpo 15–17 px, nunca menor a 12 px; contraste alto (`text-tinta` sobre blanco).
4. **Color con propósito:** azul `azul` (#0071e3) = acción/enlaces/método elegido; rojo `alerta` (#ff3b30) = lo que pide
   atención (prioridad alta, reglas violadas, relaciones raras); ámbar `ambar` = prioridad media; verde `verde` = OK.
   Todo lo demás en negro/grises.
5. **Movimiento sutil:** entradas suaves (`Reveal`, `InView`), cifras que cuentan (`Num`), barras que crecen (`Bar`).
   Nada de brillos (glow), neón, grano ni sombras de color.

## 2. Tipografía (Inter, ya configurada como `font-sans`)
| Uso | Clases |
|---|---|
| Héroe de portada | `display text-[64px] md:text-[80px] leading-[1.02]` |
| Titular de página | ya lo da `PageHeader` (48–56 px semibold) |
| Titular de sección | `display text-[32px] md:text-[40px] leading-tight` |
| Titular de mosaico | `text-[24px] font-semibold tracking-[-0.02em] text-tinta` |
| Cifra grande | `num text-[44px]–[64px] font-semibold tracking-[-0.04em] text-tinta` |
| Etiqueta sobre cifra | `eyebrow` (13 px semibold gris, sin mayúsculas forzadas) |
| Cuerpo | `text-[15px]`–`text-[17px] text-tinta` / secundario `text-gris` |
| Pie / metadatos | `text-[13px] text-gris` |
| IDs de documento y cuentas | `font-mono text-[13px]` (solo para códigos; nunca para etiquetas) |

**Prohibido:** `font-serif`, etiquetas en `uppercase` con `tracking-[0.1em+]`, `font-mono` en etiquetas o encabezados de
tabla, `text-[9px]`–`text-[11px]` para contenido.

## 3. Tokens (tailwind.config.ts)
`tinta` #1d1d1f · `gris` #6e6e73 · `gris-claro` #86868b · `gris-linea` #d2d2d7 · `gris-fondo` #f5f5f7 · `gris-suave` #fbfbfd ·
`azul` #0071e3 (`azul-texto` #0066cc para enlaces) · `alerta` #ff3b30 (`alerta-texto` #d70015) · `ambar` #ff9f0a
(`ambar-texto` #b25000) · `verde` #34c759 (`verde-texto` #248a3d). Bordes: `border-black/[0.08]`. Separadores:
`divide-black/[0.06]`. Sombras: `shadow-tile` (mosaico blanco), `shadow-flota` (paneles flotantes). Radio: `rounded-4xl` (28 px).
Utilidades: `display`, `eyebrow`, `panel` (blanco + sombra), `tile` (gris + redondeado), `glass` (blanco translúcido con blur),
`text-signal-gradient` (rojo→naranja, para UNA palabra clave por pantalla), `text-azul-gradient` (azul→morado).
Paletas JS en `@/lib/utils`: `CATEGORICA`, `COLOR_PAIS`, `colorPais()`, `ESTADO`, `NEUTRO`.

**Eliminar del tema oscuro anterior** (ya no existen o se ven mal en blanco): `bg-ink*`, `text-bone`, `bg-bone`,
`text-signal*` (usa `text-alerta` / `text-alerta-texto`), `bg-signal*`, `border-signal*`, `text-ember`, `text-mint`,
`white/[0.0x]` en bordes y fondos (usa `black/[0.0x]`), `shadow-[0_0_..._#ff5a36]`, `blur-3xl` decorativos, `bg-gradient`
oscuros, `#08090b`, `#ff5a36`, `#ece9e2`, `#8b8a85`.

## 4. Patrones de layout (copiar el espíritu de apple.com)
- **Héroe centrado**: titular enorme centrado, subtítulo gris de una línea, dos botones (`Button` azul + enlace "Ver más ›").
- **Fila de especificaciones**: 3–5 cifras grandes en columnas separadas por líneas verticales finas (`divide-x divide-black/[0.08]`).
- **Bento**: grid de mosaicos `tile` (gris) o `panel` (blanco con sombra) de distintos tamaños, `gap-5`, `p-8`–`p-10`.
- **Listas tipo Ajustes de iOS** para tablas: filas blancas dentro de un contenedor `rounded-4xl` con `divide-y divide-black/[0.06]`,
  fila con hover `hover:bg-gris-suave`, chevron `›` a la derecha cuando la fila es un enlace.
- **Control segmentado** (estado, pestañas): contenedor `rounded-full bg-black/[0.05] p-1`, opción activa `bg-white shadow-sm`.
- Enlaces de texto al estilo Apple: `text-azul-texto hover:underline` con " ›" al final ("Ver la bandeja ›").
- Espaciado generoso: secciones separadas por `mb-24`–`mb-32`.
- El encabezado fijo (navegación + barra de alcance) mide **102 px** (`ALTO_ENCABEZADO` en `shell.tsx`); las vistas a
  pantalla completa (grafo) usan `fixed inset-x-0 bottom-0 top-[102px]`.

## 5. Componentes disponibles (no reescribirlos; ya están en estilo claro)
- `@/components/ui`: `Button` (variantes `default` azul, `oscuro`, `signal` rojo, `outline`, `secondary`, `ghost`, `link`;
  tamaños `sm`, `default`, `lg`, `icon`), `Card*`, `Badge` (`critico`, `alerta`, `bueno`, `secondary`, `outline`), `Input`,
  `Textarea`, `NativeSelect`, `Label`, `Table*`, `Tabs*`, `Tip`, `Dialog*`, `Separator`, `Skeleton`.
- `@/components/app/common`: `Kpi`, `Prioridad`, `Reglas`, `Veredicto`, `Explicacion`, `DocLink`, `Empty`.
- `@/components/app/motion`: `Reveal`, `InView`, `Num` (formatos `int`, `mxn`, `mxnFull`, `pct`, `pct2`, `dec1`, `dec2`), `Bar`, `Anillo`.
- `@/components/app/charts`: `TendenciaMensual`, `BarrasLista`, `LineaMensual`, `UsuarioVsPares`, `PrAucBarras`.
- `@/components/app/shell`: `PageHeader` (props `title`, `subtitle`, `eyebrow`, `centrado`, `children`), `Marca`, `ALTO_ENCABEZADO`.

## 6. Redacción (español de México, tono Apple)
Frases cortas y afirmativas. Ej.: "Todo el universo. No una muestra." · "856 documentos piden atención." ·
"Cambia la regla. Mira el efecto." Sin jerga de IA ("potencia", "descubre el poder", "en resumen", "sin esfuerzo"),
sin emojis, sin guiones largos encadenados. Los números siempre vienen de los datos (nunca escribirlos a mano en la UI),
salvo constantes ya presentes en el código.

## 7. Reglas técnicas
- No cambies llamadas `rpc(...)`, tipos de datos, server actions, `src/lib/*`, SQL ni la lógica: **solo la capa visual**.
- No edites archivos fuera de los que te asignaron (otros agentes trabajan en paralelo en los demás).
- Componentes de servidor no pueden pasar funciones a componentes cliente.
- Verifica con `npx tsc --noEmit -p .` y `npx next lint` desde `web/`. **No** ejecutes `next dev` ni `next build`
  (el servidor de desarrollo ya está corriendo y `.next` es compartido).
