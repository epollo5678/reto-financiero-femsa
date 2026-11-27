# LedgerGraph · Auditoría de registros de diario con grafos

Reto FEMSA – Auditoría Interna Financiera (Coca-Cola FEMSA, SAP S/4HANA). Tec de Monterrey.

Revisa el **100% de los registros de diario** (no una muestra) con reglas variables del socio,
un grafo contable y un score de anomalías explicable, segmentado por **sociedad y país**.

> ⚠️ **Confidencialidad:** el Excel del socio y cualquier derivado con datos a nivel registro
> viven en `data/` y `outputs/`, que están en `.gitignore`. Nunca se suben a Git.

## Estructura

```
pipeline/     paquete Python reutilizable (ingesta, limpieza, atributos, reglas, grafo, modelos, benchmark)
notebooks/    01_exploracion, 02_grafo, 03_benchmark (.ipynb sin salidas; fuente jupytext en notebooks/_src)
sql/          migraciones de Supabase: raw → limpio → vistas (y después dimensional y motor de reglas)
tests/        pytest: limpieza, atributos, motor de reglas (casos conocidos) e integración con datos reales
docs/         PROGRESO.md, generated/ (tablas y métricas generadas por código), img/ (gráficas)
web/          app Next.js 14 (Fase 6)
databricks/   notebook autocontenido (Fase 8)
data/         ⛔ no versionado: raw/ (Excel), interim/, processed/ (parquet)
outputs/      ⛔ no versionado: notebooks ejecutados y resultados con datos
```

## Cómo correrlo (local, Windows/macOS/Linux)

```bash
# 1) Entorno Python 3.11
python3.11 -m venv .venv          # en Windows: py -3.11 -m venv .venv
.venv/Scripts/activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# 2) Datos: copiar el Excel del socio a data/raw/AnalisisDeRegistros_Datos.xlsx

# 3) Pruebas
pytest -q

# 4) Notebooks (Run All) — o desde la terminal:
jupyter nbconvert --to notebook --execute notebooks/01_exploracion.ipynb --output-dir outputs/notebooks
```

### Supabase

1. Copiar `.env.example` a `.env` y poner `SUPABASE_DB_URL` (cadena **Session pooler**, sin corchetes en la contraseña).
2. Correr el benchmark una vez (`python -m pipeline.benchmark`) para congelar los pesos del score.
3. `python -m pipeline.load_supabase` → aplica `sql/01…07`, carga raw con COPY, refresca `limpio` y `dw`, carga las
   tablas de la app, evalúa las reglas en SQL y verifica SQL vs Python (idempotente; ~3 min).
   Modelo de datos: [docs/MODELO_DIMENSIONAL.md](docs/MODELO_DIMENSIONAL.md).

### App web (Next.js 14)

```bash
cd web
npm install
cp .env.local.example .env.local   # SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (y GEMINI_API_KEY para el copiloto)
npm run dev                        # http://localhost:3000
```

La app solo llama funciones SQL (`sql/08_api_app.sql`, `09_api_acciones.sql`, `10_api_cedulas.sql`): toda la lógica
vive en Postgres. Las llaves se usan únicamente del lado del servidor.

| Pantalla | Ruta |
|---|---|
| Resumen ejecutivo (+ resumen del periodo con el copiloto) | `/` |
| Explorador del grafo (Sigma.js) | `/grafo` |
| Bandeja de excepciones (+ exportar Excel/CSV) | `/excepciones` |
| Detalle de documento (+ feedback y cédula) | `/documento/[id]` |
| Constructor de reglas con vista previa en vivo | `/reglas` |
| Reglas sugeridas | `/sugerencias` |
| Riesgo por usuario | `/usuarios`, `/usuarios/[id]` |
| Laboratorio de modelos | `/laboratorio` |

**Vercel:** importar el repo con *Root Directory* = `web` y definir `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
`GEMINI_API_KEY` (y opcional `GEMINI_MODEL`) como variables de entorno del proyecto.

### Databricks

Notebook autocontenido en [`databricks/`](databricks/) (mismos resultados que el pipeline). Guía: [docs/DATABRICKS.md](docs/DATABRICKS.md).

## Documentación

| Documento | Para qué |
|---|---|
| [METODOLOGIA.md](docs/METODOLOGIA.md) | Cada método explicado desde cero, con analogías, y cómo defenderlo |
| [RESULTADOS.md](docs/RESULTADOS.md) | Hallazgos con gráficas, recomendaciones y límites |
| [DIAGRAMA_PROCESO.md](docs/DIAGRAMA_PROCESO.md) | Cómo se aplican las reglas en cada punto del proceso (pedido del COE) |
| [MODELO_DIMENSIONAL.md](docs/MODELO_DIMENSIONAL.md) | Modelo Kimball y tablas de Supabase |
| [POWERBI_SPEC.md](docs/POWERBI_SPEC.md) | Guía para armar el tablero (relaciones, DAX, páginas, colores) |
| [GUION_DEMO.md](docs/GUION_DEMO.md) | Guion de 8–10 minutos para la presentación |
| [DATABRICKS.md](docs/DATABRICKS.md) | Importar y correr el notebook; arquitectura de producción |
| [PROGRESO.md](docs/PROGRESO.md) | Avance por fase con números clave |
| [GUIA_EQUIPO.pdf](docs/GUIA_EQUIPO.pdf) | Guía definitiva para el equipo, de nivel básico a avanzado |
