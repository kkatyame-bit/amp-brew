"""Запросы фиксированы. Принимаемые из браузера значения не попадают в SQL."""
import sqlite3
from pathlib import Path
from contextlib import closing

ROOT = Path(__file__).parent
ADD = "INSERT INTO orders(client_key,item,qty,amount) VALUES('c1',1,2,560)"
MORE = "INSERT INTO orders(client_key,item,qty,amount) VALUES('c2',3,1,290)"
BY_KEY = "SELECT amount FROM orders WHERE client_key='c1'"
OTHER = "SELECT amount FROM orders WHERE item=1"
WINDOW = """SELECT seq,action,entity,value,
    SUM(value) OVER (ORDER BY seq ROWS BETWEEN UNBOUNDED PRECEDING
                          AND CURRENT ROW) AS running,
    LAG(value) OVER (ORDER BY seq) AS previous
FROM change_log ORDER BY seq"""
SUMMARY = """SELECT action, COUNT(*) AS n, SUM(value) AS total, ROUND(AVG(value),2) AS mean
FROM change_log GROUP BY action ORDER BY action"""
AUDIT = """SELECT seq, action, entity, value, created
FROM change_log ORDER BY seq DESC LIMIT 20"""


def marker(entity, number):
    """Функция SQLite получает одну пару значений и возвращает текстовую метку."""
    return f"{entity} · {number} ₽"


def query(db, sql):
    cur = db.execute(sql)
    return [dict(zip([c[0] for c in cur.description], row)) for row in cur]


def experiment():
    with closing(sqlite3.connect(":memory:")) as db:
        db.execute("PRAGMA foreign_keys=ON")
        db.executescript((ROOT / "schema.sql").read_text(encoding="utf-8"))
        db.create_function("marker", 2, marker, deterministic=True)
        steps = []

        def observe(title, sql, why):
            steps.append({"name": title, "sql": sql, "why": why, "rows": query(db, sql)})

        audit = "SELECT seq, action, entity, value FROM change_log ORDER BY seq"
        observe("До записи", audit, "Временная база создана из schema.sql. Здесь история пока пуста.")
        db.execute("BEGIN")
        db.execute(ADD)
        observe("Внутри транзакции", audit, "Сработал AFTER INSERT. Текущее соединение уже видит строку аудита. Другим читателям ещё рано считать её подтверждённой.")
        steps[-1]["sql"] = "BEGIN;\n" + ADD + ";\n" + audit
        db.rollback()
        observe("После ROLLBACK", audit, "Откат удалил обе записи. Триггер работал в транзакции исходной команды. Внешний HTTP-вызов так отменить было бы нельзя.")
        steps[-1]["sql"] = "ROLLBACK;\n" + audit
        with db:
            db.execute(ADD)
            db.execute(MORE)
        observe("После COMMIT", audit, "Выполняем две вставки и подтверждаем их вместе. Это проверка именно таблицы и триггера в изоляции от остальных операций приложения.")
        steps[-1]["sql"] = "BEGIN;\n" + ADD + ";\n" + MORE + ";\nCOMMIT;\n" + audit
        try:
            with db:
                db.execute(ADD)
        except sqlite3.IntegrityError as exc:
            observe("Дубликат", audit, "SQLite вернула " + exc.sqlite_errorname + ". Приложение может распознать повтор раньше. Здесь проверяем последний рубеж защиты в самой таблице.")
            steps[-1]["sql"] = ADD + ";\n" + audit
        else:
            raise AssertionError("Ожидался конфликт уникальности")
        observe("Скалярная функция", "SELECT marker(entity,value) AS label FROM change_log ORDER BY seq",
                "marker вызывается отдельно для каждой строки. Python регистрирует её на этом соединении через create_function. В другом соединении без регистрации такое имя неизвестно.")
        observe("Группировка", SUMMARY, "GROUP BY сворачивает строки в одну на действие. COUNT(*) учитывает все записи группы. AVG считает среднее по значениям, отличным от NULL. Суммы храним в целых рублях.")
        observe("Окно", WINDOW, "Здесь каждая строка остаётся видимой. Окно наращивает сумму по seq. LAG показывает предыдущее значение. У первой строки предшественника нет, поэтому виден NULL.")
        for label, sql in [("План A", BY_KEY), ("План Б", OTHER)]:
            observe(label, "EXPLAIN QUERY PLAN " + sql, "Повтор заказа ищется по ключу, а не по напитку. Ключ уникален, на item отдельного индекса нет. В обычной покупке создаётся ещё запись outbox. SEARCH означает выборочное обращение, SCAN — проход. План зависит от статистики и версии SQLite. Это не измерение времени.")
        assert [len(x["rows"]) for x in steps[:5]] == [0,1,0,2,2]
        return steps


if __name__ == "__main__":
    for step in experiment():
        print(step["name"], step["rows"])
