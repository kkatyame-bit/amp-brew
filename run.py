import asyncio
import hmac
import json
from contextlib import asynccontextmanager, suppress
from fastapi import Header, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from base import app, init, rows, serve, tx
from delivery import sign, accept, relay


@asynccontextmanager
async def startup(_):
    task = asyncio.create_task(relay())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app.router.lifespan_context = startup


class Drink(BaseModel, extra="forbid"):
    item: int = Field(strict=True, gt=0)
    qty: int = Field(strict=True, ge=1, le=6)
    key: str = Field(min_length=1, max_length=80)


@app.post("/api/orders", status_code=201)
def order(drink: Drink):
    with tx(True) as db:
        previous = db.execute("SELECT id,item,qty FROM orders WHERE client_key=?", (drink.key,)).fetchone()
        if previous:
            if (previous["item"], previous["qty"]) != (drink.item, drink.qty):
                raise HTTPException(409, "Ключ уже использован")
            return {"id": previous["id"]}
        row = db.execute("SELECT price FROM menu WHERE id=?", (drink.item,)).fetchone()
        if not row:
            raise HTTPException(404, "Позиция не найдена")
        op = db.execute("INSERT INTO orders(client_key,item,qty,amount) VALUES(?,?,?,?)",
                        (drink.key, drink.item, drink.qty, row["price"]*drink.qty))
        db.execute("INSERT INTO outbox(id) VALUES(?)", (op.lastrowid,))
        return {"id": op.lastrowid}


@app.post("/hooks/kitchen")
async def hook(request: Request, x_signature: str = Header("")):
    raw = await request.body()
    if not hmac.compare_digest(x_signature.encode(), sign(raw).encode()):
        raise HTTPException(401, "Неверная подпись")
    return {"created": accept(json.loads(raw)["id"])}


@app.get("/api/orders")
def orders():
    with tx() as db:
        return rows(db, """SELECT o.id,o.item,o.qty,o.amount,
              CASE WHEN o.done THEN 'Выдан' WHEN k.event_id IS NOT NULL THEN 'У бариста'
              ELSE 'В очереди' END AS status FROM orders o LEFT JOIN kitchen k
              ON o.id=k.event_id ORDER BY o.id DESC""")


@app.post("/api/orders/{number}/finish")
def finish(number: int):
    with tx(True) as db:
        op = db.execute("UPDATE orders SET done=1 WHERE id=? AND id IN (SELECT event_id FROM kitchen)",
                        (number,))
        if not op.rowcount:
            raise HTTPException(409, "Бариста ещё не получил заказ")
    return {"id": number}


@app.get("/api/stream")
async def stream(request: Request):
    async def updates():
        last = None
        while not await request.is_disconnected():
            current = await asyncio.to_thread(orders)
            if current != last:
                yield "data: " + json.dumps(current, ensure_ascii=False) + "\n\n"
                last = current
            else:
                yield ": alive\n\n"
            await asyncio.sleep(1)
    return StreamingResponse(updates(), media_type="text/event-stream")


if __name__ == "__main__":
    init()
    serve()
