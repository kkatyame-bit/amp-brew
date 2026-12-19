"""Интеграционная проверка на отдельных портах и временной SQLite."""
import os
import subprocess
import sys
import socket
import time
import tempfile
from pathlib import Path
import httpx
import sqlite3


def port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def verify(c, db):
    assert c.get("/").status_code == 200
    assert "data-live" in c.get("/").text
    assert c.get("/api/docs").status_code == 200
    r=c.post("/api/orders",json={"item":1,"qty":2,"key":"abc"})
    assert r.status_code==201
    assert c.post("/hooks/kitchen",json={"id":1}).status_code==401
    assert c.post("/api/orders",json={"item":1,"qty":2,"key":"abc"}).json()==r.json()
    assert c.post("/api/orders",json={"item":2,"qty":2,"key":"abc"}).status_code==409
    for _ in range(50):
        if db.execute("SELECT sent FROM outbox").fetchone()[0]:
            break
        time.sleep(.15)
    assert db.execute("SELECT COUNT(*) FROM kitchen").fetchone()[0]==1
    assert c.post("/api/orders/1/finish").status_code==200
    with c.stream("GET","/api/stream") as r:
        assert "Выдан" in next(r.iter_lines())
    assert not db.execute("PRAGMA foreign_key_check").fetchall()


def check():
    with tempfile.TemporaryDirectory() as work:
        addr = port()
        database = Path(work) / "test.db"
        env = dict(os.environ, PORT=str(addr), RPC_PORT=str(port()),
                   APP_DB=str(database), BIND="127.0.0.1")
        proc = subprocess.Popen([sys.executable, "-B", "run.py"], env=env)
        try:
            with httpx.Client(base_url=f"http://127.0.0.1:{addr}", trust_env=False) as c:
                for _ in range(120):
                    assert proc.poll() is None, "Ошибка при запуске"
                    try:
                        if c.get("/api/health").status_code == 200:
                            break
                    except httpx.RequestError:
                        pass
                    time.sleep(.15)
                else:
                    raise RuntimeError("Не дождались сервера")
                db = sqlite3.connect(database)
                try:
                    verify(c, db)
                finally:
                    db.close()
        finally:
            proc.terminate()
            proc.wait(timeout=10)
        print("OK amp-brew")


if __name__ == "__main__":
    check()
