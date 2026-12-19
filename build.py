"""Собирает справочник и архив из явного списка файлов. Данные и конфиги окружения не входят."""
from pathlib import Path
from lab import experiment
import json
import zipfile

ROOT = Path(__file__).parent
SLUG = "amp-brew"
SOURCES = ["run.py","delivery.py","base.py","schema.sql","docs/app.js","requirements.txt","check.py","lab.py"]
ASSETS = ["docs/index.html", "docs/base.js", "docs/base.css", "docs/style.css",
          "docs/latin.woff2", "docs/cyrillic.woff2", "docs/Inter-LICENSE.txt",
          "docs/.nojekyll", "docs/source.js"]
VISUALS = ["docs/diagrams/architecture.svg","docs/diagrams/architecture.puml","docs/diagrams/sequence.svg","docs/diagrams/sequence.puml"]
FILES = SOURCES + ASSETS + VISUALS + ["docs/study.css", "docs/study.js", "examples.json"] + ["build.py", "guide.json", "README.md", ".gitignore",
                            "Dockerfile", ".dockerignore", "compose.yaml", ".devcontainer/devcontainer.json"]


def build():
    guide = json.loads((ROOT / "guide.json").read_text(encoding="utf-8"))
    code = {n: (ROOT / n).read_text(encoding="utf-8") for n in SOURCES}
    for n in ("docs/base.js", "Dockerfile", "compose.yaml", ".devcontainer/devcontainer.json"):
        code[n] = (ROOT / n).read_text(encoding="utf-8")
    guide["study"]["lab"] = experiment()
    guide["study"]["responses"] = json.loads((ROOT / "examples.json").read_text(encoding="utf-8"))
    for title, _, _, name, marker in guide["study"]["patterns"]:
        if marker not in code[name]:
            raise ValueError(f"{title} — не найден фрагмент {name}")
    for title, name, marker, _ in guide["layers"]:
        if marker not in code[name]:
            raise ValueError(f"{title} — не найден фрагмент {name}")
    js = "const guide = " + json.dumps(guide, ensure_ascii=False) + ";\n"
    js += "const codes = " + json.dumps(code, ensure_ascii=False) + ";\n"
    (ROOT / "docs/source.js").write_bytes(js.encode())
    with zipfile.ZipFile(ROOT / "docs/project.zip", "w") as archive:
        for name in FILES:
            data = (ROOT / name).read_bytes()
            if not name.endswith(".woff2"):
                data = data.replace(b"\r\n", b"\n")
            if name == "docs/source.js":
                # Вложенный ZIP не копирует сам себя. Ссылка ведёт к опубликованной сборке.
                data += b"const unpacked = true;\n"
            info = zipfile.ZipInfo(SLUG + "/" + name, date_time=(2026, 12, 19, 0, 0, 0))
            archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)


if __name__ == "__main__":
    build()
