"""Общие границы приложения. Запуск из корня репозитория."""
import os
import sqlite3
from contextlib import contextmanager, closing
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException
from uuid import uuid4

ROOT = Path(__file__).parent
PORT = int(os.getenv("PORT", "8115"))
DB = Path(os.getenv("APP_DB", str(ROOT / "data" / "app.db")))
app = FastAPI(title="Зёрна", docs_url="/api/docs", redoc_url=None)


@contextmanager
def tx(write=False):
    """Отдельное соединение на операцию. Ошибка внутри блока вызывает rollback."""
    with closing(sqlite3.connect(DB, timeout=4)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        with db:
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db


def rows(db, sql, args=()):
    return [dict(row) for row in db.execute(sql, args)]


def init():
    DB.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(DB)) as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("PRAGMA foreign_keys=ON")
        db.executescript((ROOT / "schema.sql").read_text(encoding="utf-8"))


@app.middleware("http")
async def request_context(request: Request, call_next):
    request.state.rid = uuid4().hex[:16]
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.rid
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(HTTPException)
async def http_failure(request: Request, exc: HTTPException):
    return JSONResponse({"detail": exc.detail}, exc.status_code, headers=exc.headers)


@app.exception_handler(RequestValidationError)
async def invalid(request: Request, exc: RequestValidationError):
    issue = exc.errors()[0]
    return JSONResponse({"detail": "Проверьте поле " + ".".join(map(str, issue["loc"])),
                         "reason": issue["type"]}, 422)


@app.exception_handler(sqlite3.OperationalError)
async def unavailable(request: Request, exc: sqlite3.OperationalError):
    return JSONResponse({"detail": "База временно недоступна"}, 503,
                        headers={"Retry-After": "2"})


@app.get("/api/insights")
def insights():
    """Только чтение. В аудит не включаются секреты, заголовки и тела запросов."""
    from lab import AUDIT
    with tx() as db:
        return rows(db, AUDIT)


@app.get("/api/lab")
def lab():
    from lab import experiment
    return experiment()


@app.get("/api/health")
def health():
    with tx() as db:
        db.execute("SELECT 1")
    return {"ok": True}


@app.get("/", include_in_schema=False)
def home():
    html = (ROOT / "docs" / "index.html").read_text(encoding="utf-8")
    return HTMLResponse(html.replace('<html lang="ru">', '<html lang="ru" data-live>'))


def serve():
    import uvicorn
    app.mount("/", StaticFiles(directory=ROOT / "docs"))
    uvicorn.run(app, host=os.getenv("BIND", "127.0.0.1"), port=PORT,
                access_log=False)
