"""API y servidor web de la calculadora científica (FastAPI + Uvicorn)."""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .calculator import CONSTANTS, FUNCTION_DOCS, CalculationError, evaluate

STATIC_DIR = Path(__file__).parent / "static"

app = FastAPI(
    title="Calculadora Científica",
    description="API REST para evaluar expresiones matemáticas científicas.",
    version="1.0.0",
)


class EvaluateRequest(BaseModel):
    expression: str = Field(..., examples=["sin(30) + 2^3 * sqrt(16)"])
    angle_mode: Literal["rad", "deg"] = "rad"
    ans: float = Field(0.0, description="Último resultado, accesible como 'ans'")


class EvaluateResponse(BaseModel):
    expression: str
    result: float
    angle_mode: str


@app.get("/api/health", tags=["sistema"])
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/evaluate", response_model=EvaluateResponse, tags=["cálculo"])
def evaluate_expression(payload: EvaluateRequest) -> EvaluateResponse:
    try:
        result = evaluate(payload.expression, payload.angle_mode, payload.ans)
    except CalculationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return EvaluateResponse(
        expression=payload.expression, result=result, angle_mode=payload.angle_mode
    )


@app.get("/api/functions", tags=["cálculo"])
def list_functions() -> dict:
    return {
        "functions": FUNCTION_DOCS,
        "constants": CONSTANTS,
        "operators": ["+", "-", "*", "/", "%", "^", "!", "( )"],
    }


@app.middleware("http")
async def no_cache_ui(request: Request, call_next):
    """Evita que el navegador use una versión vieja de la UI tras actualizarla."""
    response = await call_next(request)
    if not request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-cache"
    return response


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")
