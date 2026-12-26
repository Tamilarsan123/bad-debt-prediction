import hashlib
import os
import pickle
import secrets
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

root = Path(__file__).parent
raw = (root / "models/best_model.pkl").read_bytes()
if hashlib.sha256(raw).hexdigest() != "ea5416429446904d4c42f5fbfdc17fa6fceb06c7cb7b4ad8978ffab5c732824f":
    raise RuntimeError("Unexpected model file")
model = pickle.loads(raw)
bad = int(os.getenv("BAD_CLASS", "1"))
if bad not in (0, 1):
    raise ValueError("BAD_CLASS must be 0 or 1")
source = root / "data/customers.csv"
demo = not source.exists()
token = os.getenv("APP_TOKEN", "")
if not demo and len(token) < 20:
    raise RuntimeError("Set APP_TOKEN with at least 20 characters for private records")
records = pd.read_csv(root / "data/demo.csv" if demo else source, dtype=str)
if set(records.columns) != set(model.feature_names_in_):
    raise ValueError("Use the exact template.csv columns")
ids = records.Customer
if not ids.str.fullmatch(r"[0-9]{1,18}").all() or ids.isna().any() or ids.duplicated().any():
    raise ValueError("Expected unique numeric customer IDs")
records = records[model.feature_names_in_].apply(pd.to_numeric, errors="raise")
records.index = ids
if not np.isfinite(records.values).all():
    raise ValueError("Missing or infinite values")
intervals = {}
path = root / "data/bootstrap.csv"
if not demo and path.exists():
    draws = pd.read_csv(path, dtype={"Customer": str}).set_index("Customer")
    if not draws.index.is_unique or not draws.index.isin(ids).all() or draws.shape[1] < 200:
        raise ValueError("Expected one row per known ID with at least 200 bootstrap scores")
    if not ((draws >= 0) & (draws <= 1)).all().all():
        raise ValueError("Invalid bootstrap probability")
    for key, row in draws.iterrows():
        intervals[key] = np.quantile(row if bad else 1-row, [.025, .975]).tolist()

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def protect(request: Request, call_next):
    if token and request.url.path != "/health":
        import base64
        expected = "Basic " + base64.b64encode(f"analyst:{token}".encode()).decode()
        if not secrets.compare_digest(request.headers.get("authorization", "").encode(), expected.encode()):
            return Response(status_code=401, headers={"WWW-Authenticate": 'Basic realm="DebtLens"'})
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Frame-Options"] = "DENY"
    return response


@app.get("/health")
def health():
    return {"ready": True}


@app.get("/")
def home():
    return FileResponse(root / "web/index.html")


@app.get("/config")
def config():
    return {"demo": demo, "examples": ids[:3].tolist() if demo else [], "bad": bad}


@app.post("/lookup")
def lookup(payload: dict):
    key = payload.get("id")
    if not isinstance(key, str) or key not in records.index:
        raise HTTPException(404, "Customer ID not found. Check the digits and try again.")
    x = records.loc[[key]]
    score = float(model.predict_proba(x)[0, bad])
    return dict(id=key, details=x.iloc[0].to_dict(), score=score,
                margin=float(model.decision_function(x)[0]) * (1 if bad else -1),
                interval=intervals.get(key),
                verdict="Bad debt" if model.predict(x)[0] == bad else "Good debt")


app.mount("/web", StaticFiles(directory=root / "web"))
