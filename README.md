# Calculadora científica — Grupo 3

**Integrante:** Wilfri Martínez

Plataforma web simple con UI/UX de calculadora científica y API REST en Python,
construida con **FastAPI**, servida con **Uvicorn** y empaquetada con **Dockerfile**.

| Requisito del taller | Dónde está |
|---|---|
| WebApp simple + UI/UX | `app/static/` (HTML, CSS, JS) |
| APIs | `app/main.py` (`/api/evaluate`, `/api/functions`, `/api/health`) |
| Python | `app/calculator.py` (motor de cálculo) |
| FastAPI | `app/main.py` |
| Uvicorn | `uvicorn app.main:app` |
| Dockerfile | `Dockerfile` |

**Extra:** panel *Ángulo* con gráfica de torta que dibuja el ángulo de cada cálculo (grados, radianes, fracción de π y % del círculo).

## Estructura

```
calculadora-cientifica-grupo3/
├── app/
│   ├── main.py          # FastAPI: rutas de la API y servidor de la UI
│   ├── calculator.py    # Motor de cálculo seguro (AST, sin eval)
│   └── static/          # UI: index.html, styles.css, app.js
├── tests/test_api.py
├── requirements.txt
└── Dockerfile
```

## Ejecutar en local

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Abre http://localhost:8000 (UI) o http://localhost:8000/docs (Swagger).

## Ejecutar con Docker

```bash
docker build -t calculadora .
docker run -p 8000:8000 calculadora
```

## API

| Método | Ruta              | Descripción                         |
|--------|-------------------|-------------------------------------|
| POST   | `/api/evaluate`   | Evalúa una expresión                |
| GET    | `/api/functions`  | Lista funciones, constantes y operadores |
| GET    | `/api/health`     | Estado del servicio                 |

```bash
curl -X POST http://localhost:8000/api/evaluate \
  -H "Content-Type: application/json" \
  -d '{"expression": "sin(30) + 2^3 * sqrt(16)", "angle_mode": "deg"}'
# {"expression":"sin(30) + 2^3 * sqrt(16)","result":32.5,"angle_mode":"deg"}
```

Soporta `+ - * / % ^ !`, paréntesis, `pi`, `e`, `ans`, trigonométricas (DEG/RAD),
hiperbólicas, `ln`, `log`, `log2`, `exp`, `sqrt`, `cbrt`, `root`, `abs`, `fact`,
`floor`, `ceil`, `round`.

## Tests

```bash
pip install -r requirements-dev.txt
pytest
```
