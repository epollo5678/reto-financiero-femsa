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

Avance por fase: [docs/PROGRESO.md](docs/PROGRESO.md).
