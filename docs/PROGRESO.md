# Progreso de LedgerGraph

Todas las cifras de este archivo salen de `docs/generated/*.json` (generados por los notebooks).

## Fase 1 · Ingesta, exploración y calidad de datos — ✅ completa (26-nov-2026)

**Qué se construyó**
- `pipeline/ingest.py`, `clean.py`, `features.py`, `quality.py`, `build.py`: ingesta (todo texto), limpieza con
  reglas RN-01…RN-13, tabla acondicionada a nivel partida y documento, perfil de columnas, 36 pruebas de calidad
  y bitácora INC-01…INC-13.
- `pipeline/rules_engine.py` + `pipeline/reglas/*.json`: motor de reglas declarativas (adelanto de la Fase 4,
  necesario como línea base del benchmark).
- `notebooks/01_exploracion.ipynb` (Run All ≈ 40 s).
- SQL en Supabase (aplicado): `raw.*` (5 tablas), `limpio.*` (parámetros, mapeo de rubros editable, catálogos,
  `lineas`), `limpio.refrescar()`, `limpio.v_lineas`, `limpio.mv_documentos`, `limpio.v_calidad`. RLS activo.
- `pipeline/load_supabase.py`: carga idempotente con COPY + verificación SQL vs Python.
- `tests/`: 23 pruebas (limpieza, atributos, motor de reglas con casos conocidos, integración con datos reales).

**Números clave**
| Métrica | Valor |
|---|---|
| Partidas / documentos | 200,000 / 84,893 (4 sociedades, 3 países, ene–sep 2026) |
| Pruebas de calidad | 36 de 36 OK (0 descuadrados, conversión ≤ $0.005, 0 huérfanos) |
| Combinaciones cuenta+S/H | 161 (66 con ≤ 10 documentos: 246 docs, $27.79 M) |
| Señales de control | baja 26 · genérico 15 · manual en fin de semana 394 · post-corte 204 · creación futura 10 · rezago > 30 d 114 · redondo 27 |
| Regla R4 literal → ajustada | 17,917 → 58 documentos (IVA trasladado excluido por configuración) |
| Casos conocidos | 10 usuarios, 219 documentos (3 dados + 7 descubiertos) |

**Hallazgos nuevos de la fase**
- **INC-12**: Depreciación acumulada y Estimación de incobrables (cuentas complementarias) están dentro de rubros
  de activo → R3/R5 marcan depreciaciones normales.
- **INC-13**: IVA trasladado está en el rubro Pasivos → R4 marca cada factura de venta.
- R1/R2 literales están dominadas por flujos automáticos normales: intereses (431) y comisiones bancarias (3,038)
  registrados por la interfaz bancaria.
- RMORALESC: además de montos redondos, sus importes no redondos se agrupan justo debajo de $50,000
  (patrón típico de fraccionamiento para no rebasar un umbral de autorización).

**Pendiente**
- ⏳ Cargar los datos a Supabase: falta `SUPABASE_DB_URL` en `.env`. El esquema ya está creado; al correr
  `python -m pipeline.load_supabase` se carga y se verifica contra las métricas de Python.
- Balanzas contables (INC-11) y movimientos FAR / inversiones en proceso (INC-10): dependen del socio.

## Fase 2 · El grafo contable — ✅ completa (26-nov-2026)

**Qué se construyó**
- `pipeline/graph.py`: grafo de co-ocurrencia (docs, monto, PMI), flujo dirigido cargo → abono con reparto
  proporcional, bipartitos usuario–cuenta y usuario–combinación, grafo heterogéneo documento–cuenta–usuario–sociedad
  y subgrafo de explicación; Louvain y Leiden con barrido de resolución y estabilidad (ARI entre semillas);
  centralidad (fuerza, intermediación, PageRank, PageRank del flujo); coeficiente de participación; distancia a pares.
- `notebooks/02_grafo.ipynb` (Run All ≈ 20 s), `docs/generated/fase2_*`, 4 gráficas en `docs/img/f2_*`.
- 6 pruebas nuevas (`tests/test_graph.py`).

**Números clave** (fuente: `docs/generated/fase2_metricas.json`)
| Métrica | Valor |
|---|---|
| Grafo de cuentas | 44 nodos, 150 aristas, densidad 0.159, 2 componentes (la depreciación queda aislada) |
| Comunidades | 7 · modularidad 0.551 · Louvain = Leiden (ARI 1.0) · estable entre 10 semillas (ARI 1.0) |
| Ciclos recuperados sin supervisión | Ventas y cobranza · Compras y pagos · Inventarios y costo · Provisiones · Tesorería e intereses · Depreciación · Incobrables |
| Aristas raras (≤ 10 docs) | 55 de 150 |
| Documentos que cruzan comunidades | 9.07% del universo vs **52.05%** de los casos conocidos (5.7×) |
| Distancia a pares (top) | FTREJO 0.77 · CAGUILAR 0.70 · GSALINAS 0.58 · RMORALESC 0.44 |

**Lectura**: las cuentas de bancos, clientes y proveedores son los grandes puentes entre ciclos; por eso tocar bancos
no es raro por sí mismo, lo raro es *con qué* se toca. El grafo convierte esa intuición en números (rareza de aristas,
cruce de comunidades, distancia a pares) que alimentan el score de la Fase 3.
