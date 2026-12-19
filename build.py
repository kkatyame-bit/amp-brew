"""Собирает справочник и архив из явного списка файлов. Данные и конфиги окружения не входят."""
from pathlib import Path
from lab import experiment
import json
import zipfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).parent
SLUG = "amp-brew"
SOURCES = ["run.py","delivery.py","base.py","schema.sql","docs/app.js","requirements.txt","check.py","lab.py"]
ASSETS = ["docs/index.html", "docs/base.js", "docs/base.css", "docs/style.css",
          "docs/latin.woff2", "docs/cyrillic.woff2", "docs/Inter-LICENSE.txt",
          "docs/.nojekyll", "docs/source.js"]
VISUALS = ["docs/diagrams/architecture.svg","docs/diagrams/architecture.puml","docs/diagrams/sequence.svg","docs/diagrams/sequence.puml"]
FLOWS = ["inside", "partners", "exchange"]
VISUALS += [f"docs/diagrams/{name}.{ext}" for name in FLOWS for ext in ("svg", "puml")]
FILES = ["flows.json", "docs/flows.js", "docs/flows.css"] + SOURCES + ASSETS + VISUALS + ["docs/study.css", "docs/study.js", "examples.json"] + ["build.py", "guide.json", "README.md", ".gitignore",
                            "Dockerfile", ".dockerignore", "compose.yaml", ".devcontainer/devcontainer.json"]


def load_flows():
    """Встраиваем локальный результат PlantUML, чтобы карта работала даже из file://."""
    maps = json.loads((ROOT / "flows.json").read_text(encoding="utf-8"))
    assert set(maps) == set(FLOWS)
    for name, spec in maps.items():
        svg = (ROOT / f"docs/diagrams/{name}.svg").read_text(encoding="utf-8")
        root = ET.fromstring(svg)
        nodes, links = set(), set()
        for elem in root.iter():
            if elem.tag.split("}")[-1].lower() in {"script", "foreignobject", "iframe", "image"}:
                raise ValueError(f"{name}: unexpected SVG content")
            if any(k.lower().startswith("on") or k.endswith("href") for k in elem.attrib):
                raise ValueError(f"{name}: unexpected SVG attributes")
            if elem.get("class") == "entity":
                nodes.add(elem.get("data-entity"))
            if elem.get("class") == "link":
                links.add(frozenset((elem.get("data-entity-1"), elem.get("data-entity-2"))))
        assert nodes == set(spec["nodes"]), (name, nodes)
        edges = {frozenset(pair.split("_")) for pair in spec["edges"]}
        assert links == edges, (name, links ^ edges)
        used = {s for _, steps in spec["paths"] for s in steps.split()}
        assert used == set(spec["steps"])
        for link, protocol, title, description, body, result, tone in spec["steps"].values():
            assert frozenset(link.split("_")) in links, (name, link)
            assert all((protocol, title, description))
        spec["svg"] = svg[svg.index("<svg"):]
    return maps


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
    js += "const flowMaps = " + json.dumps(load_flows(), ensure_ascii=False) + ";\n"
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
