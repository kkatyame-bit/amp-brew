import asyncio
import hashlib
import hmac
import json
import os
import secrets
import httpx
from base import tx, PORT

# Отправитель и получатель работают внутри одного процесса локального стенда.
SECRET = (os.getenv("HOOK_SECRET") or secrets.token_hex(32)).encode()


def sign(body):
    return hmac.new(SECRET, body, hashlib.sha256).hexdigest()


def accept(event):
    with tx(True) as db:
        return bool(db.execute("""INSERT INTO kitchen(event_id)
                         SELECT id FROM outbox WHERE id=? ON CONFLICT DO NOTHING""",
                               (event,)).rowcount)


async def relay():
    async with httpx.AsyncClient(trust_env=False, timeout=2) as client:
        while True:
            await asyncio.sleep(.8)
            with tx() as db:
                batch = db.execute("""SELECT id FROM outbox WHERE sent=0
                                      AND retry_at<=unixepoch() ORDER BY id LIMIT 10""").fetchall()
            for item in batch:
                raw = json.dumps({"id": item["id"]}).encode()
                try:
                    res = await client.post(f"http://127.0.0.1:{PORT}/hooks/kitchen",
                                            content=raw, headers={"X-Signature": sign(raw),
                                                                  "Content-Type": "application/json"})
                    res.raise_for_status()
                except httpx.HTTPError:
                    with tx(True) as db:
                        db.execute("""UPDATE outbox SET attempts=attempts+1,
                                retry_at=unixepoch()+min(60,1 << min(attempts,6)) WHERE id=?""",
                                   (item["id"],))
                else:
                    with tx(True) as db:
                        db.execute("UPDATE outbox SET sent=1, attempts=attempts+1 WHERE id=?",
                                   (item["id"],))
