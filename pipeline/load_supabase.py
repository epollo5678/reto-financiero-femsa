"""Carga reproducible e idempotente del Excel del socio a Supabase (Postgres).

Uso:
    python -m pipeline.load_supabase            # carga raw + refresca limpio + verifica
    python -m pipeline.load_supabase --verificar  # solo compara SQL vs Python

Requiere en `.env` (raíz del repo, NO se versiona):
    SUPABASE_DB_URL=postgresql://postgres.<ref>:<password>@aws-...pooler.supabase.com:5432/postgres

Idempotencia: dentro de UNA transacción se vacían las tablas raw (TRUNCATE) y se
vuelven a llenar con COPY; si algo falla se hace rollback y la base queda como estaba.
Después se llama a `limpio.refrescar()`, que reconstruye la capa limpia.
"""
from __future__ import annotations

import argparse
import json
import os
import sys

import pandas as pd

from . import config
from .ingest import _file_hash, load_raw

RAW_TABLES = {
    "Registros": "raw.registros",
    "Cat_Cuentas": "raw.cat_cuentas",
    "Cat_TiposDoc": "raw.cat_tiposdoc",
    "Cat_Sociedades": "raw.cat_sociedades",
    "Cat_Usuarios": "raw.cat_usuarios",
}


def get_db_url() -> str:
    try:
        from dotenv import load_dotenv
        load_dotenv(config.REPO_ROOT / ".env")
    except ImportError:
        pass
    url = os.environ.get("SUPABASE_DB_URL")
    if not url:
        sys.exit("Falta SUPABASE_DB_URL en .env (Supabase → Project Settings → Database → Connection string, "
                 "modo 'Session pooler'). Ver .env.example.")
    return url


def _rows(df: pd.DataFrame):
    for rec in df.itertuples(index=False, name=None):
        yield tuple(None if (v is None or (isinstance(v, float) and pd.isna(v))) else str(v) for v in rec)


def load_raw_to_db(conn, raw: dict[str, pd.DataFrame]) -> dict:
    counts = {}
    with conn.cursor() as cur:
        cur.execute("truncate " + ", ".join(RAW_TABLES.values()))
        for sheet, table in RAW_TABLES.items():
            df = raw[sheet]
            cols = ", ".join(f'"{c}"' for c in df.columns)
            with cur.copy(f"copy {table} ({cols}) from stdin") as cp:
                for row in _rows(df):
                    cp.write_row(row)
            counts[sheet] = len(df)
        cur.execute("insert into raw.cargas (archivo, hash_archivo, filas) values (%s, %s, %s)",
                    (config.EXCEL_PATH.name, _file_hash(config.EXCEL_PATH), json.dumps(counts)))
    return counts


def refresh_clean(conn) -> dict:
    with conn.cursor() as cur:
        cur.execute("select limpio.refrescar()")
        return cur.fetchone()[0]


def verify(conn) -> pd.DataFrame:
    """Compara conteos de SQL (limpio.mv_documentos) contra las métricas de Python (fase1_metricas.json)."""
    from .reporting import read_metrics
    py = read_metrics("fase1_metricas")
    q = {
        "documentos": "select count(*) from limpio.mv_documentos",
        "partidas": "select count(*) from limpio.lineas",
        "documentos_descuadrados": "select count(*) from limpio.mv_documentos where not cuadra",
        "combinaciones_distintas": "select count(distinct combinacion) from limpio.mv_documentos",
        "monto_total_mxn": "select round(sum(monto_mxn), 2) from limpio.mv_documentos",
    }
    for s in py["senales"]:
        q[f"senales.{s}"] = f"select count(*) from limpio.mv_documentos where {s}"
    rows = []
    with conn.cursor() as cur:
        for k, sql in q.items():
            cur.execute(sql)
            v_sql = cur.fetchone()[0]
            v_py = py["senales"][k.split(".", 1)[1]] if k.startswith("senales.") else py[k]
            ok = abs(float(v_sql) - float(v_py)) <= 0.05   # conteos exactos; montos al centavo (tolerancia de redondeo)
            rows.append({"metrica": k, "sql": float(v_sql), "python": float(v_py), "coincide": ok})
    return pd.DataFrame(rows)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--verificar", action="store_true", help="solo verificar SQL vs Python")
    args = ap.parse_args(argv)
    import psycopg
    with psycopg.connect(get_db_url(), autocommit=False) as conn:
        if not args.verificar:
            raw = load_raw()
            counts = load_raw_to_db(conn, raw)
            conn.commit()
            print("raw cargado:", counts)
            res = refresh_clean(conn)
            conn.commit()
            print("limpio refrescado:", res)
        v = verify(conn)
        print(v.to_string(index=False))
        return 0 if v.coincide.all() else 1


if __name__ == "__main__":
    raise SystemExit(main())
