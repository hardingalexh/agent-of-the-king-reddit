from __future__ import annotations

from io import BytesIO
from typing import Any

from pypdf import PdfReader


def _coerce_int(value: Any, default: int = 0) -> int:
    try:
        text = str(value or "").strip()
        return int(text) if text else default
    except (TypeError, ValueError):
        return default


def _clean_text(value: Any, default: str = "") -> str:
    text = str(value or "").strip()
    return text or default


def _widget_groups(reader: PdfReader) -> list[dict[str, Any]]:
    page = reader.pages[0]
    annots_ref = page.get("/Annots")
    annots = annots_ref.get_object() if hasattr(annots_ref, "get_object") else annots_ref or []
    widgets: list[dict[str, Any]] = []
    for annot in annots:
        obj = annot.get_object()
        name = obj.get("/T")
        rect = obj.get("/Rect")
        if not name or not rect:
            continue
        x1, y1, x2, y2 = map(float, rect)
        widgets.append(
            {
                "name": str(name),
                "x": x1,
                "y": y1,
                "x2": x2,
                "y2": y2,
            }
        )
    return widgets


def _is_checked(value: Any) -> bool:
    if value is None:
        return False
    normalized = str(value).strip()
    return normalized not in {"", "Off", "/Off", "None"}


def _count_track(field_values: dict[str, Any], field_names: list[str]) -> int:
    return sum(1 for field_name in field_names if _is_checked(field_values.get(field_name)))


def _field_text(field_values: dict[str, Any], field_name: str, default: str = "") -> str:
    return _clean_text(field_values.get(field_name), default)


def _parse_flaw_entry(value: str) -> dict[str, Any]:
    text = _clean_text(value, "")
    if not text:
        return {}
    return {
        "name": text,
        "category": "",
        "description": "",
        "source": "Imported PDF",
        "is_custom": True,
    }


def import_character_sheet_pdf(pdf_bytes: bytes) -> dict[str, Any]:
    reader = PdfReader(BytesIO(pdf_bytes))
    fields = reader.get_fields() or {}
    field_values = {str(name): field.get("/V") for name, field in fields.items()}
    widgets = _widget_groups(reader)

    mental_order = ["academics", "computer", "crafts", "investigation", "medicine", "occult", "politics", "science"]
    physical_order = ["athletics", "brawl", "drive", "firearms", "larceny", "stealth", "survival", "weaponry"]
    social_order = ["animal_ken", "empathy", "expression", "intimidation", "persuasion", "socialize", "streetwise", "subterfuge"]

    attributes = {
        "mental": {"intelligence": 0, "wits": 0, "resolve": 0},
        "physical": {"strength": 0, "dexterity": 0, "stamina": 0},
        "social": {"presence": 0, "manipulation": 0, "composure": 0},
    }

    top_attribute_widgets = [widget for widget in widgets if widget["name"].startswith("dot") and widget["x"] >= 180 and widget["y"] >= 560]
    top_attribute_rows: dict[float, list[dict[str, Any]]] = {}
    for widget in top_attribute_widgets:
        top_attribute_rows.setdefault(round(widget["y"], 2), []).append(widget)
    sorted_rows = [row for _, row in sorted(top_attribute_rows.items(), key=lambda item: item[0], reverse=True)]
    for row_index, row_widgets in enumerate(sorted_rows[:3]):
        row_widgets.sort(key=lambda widget: widget["x"])
        grouped = [row_widgets[0:5], row_widgets[5:10], row_widgets[10:15]]
        row_values = [_count_track(field_values, [widget["name"] for widget in group]) for group in grouped]
        if row_index == 0:
            attributes["physical"]["strength"] = row_values[0]
            attributes["social"]["presence"] = row_values[1]
            attributes["mental"]["intelligence"] = row_values[2]
        elif row_index == 1:
            attributes["physical"]["dexterity"] = row_values[0]
            attributes["social"]["manipulation"] = row_values[1]
            attributes["mental"]["wits"] = row_values[2]
        elif row_index == 2:
            attributes["physical"]["stamina"] = row_values[0]
            attributes["social"]["composure"] = row_values[1]
            attributes["mental"]["resolve"] = row_values[2]

    ability_rows = [widget for widget in widgets if widget["name"].startswith("dot") and 180 <= widget["x"] <= 220 and widget["y"] < 560]
    ability_rows_by_y: dict[float, list[dict[str, Any]]] = {}
    for widget in ability_rows:
        ability_rows_by_y.setdefault(round(widget["y"], 2), []).append(widget)
    sorted_ability_rows = [row for _, row in sorted(ability_rows_by_y.items(), key=lambda item: item[0], reverse=True)]

    skill_values: list[int] = []
    for row_widgets in sorted_ability_rows:
        row_widgets.sort(key=lambda widget: widget["x"])
        skill_values.append(_count_track(field_values, [widget["name"] for widget in row_widgets]))

    skills = {
        "mental": {key: 0 for key in mental_order},
        "physical": {key: 0 for key in physical_order},
        "social": {key: 0 for key in social_order},
    }
    all_skill_keys = mental_order + physical_order + social_order
    for index, skill_key in enumerate(all_skill_keys):
        rating = skill_values[index] if index < len(skill_values) else 0
        if index < len(mental_order):
            skills["mental"][skill_key] = rating
        elif index < len(mental_order) + len(physical_order):
            skills["physical"][skill_key] = rating
        else:
            skills["social"][skill_key] = rating

    merit_rows = [widget for widget in widgets if widget["name"].startswith("dot") and 340 <= widget["x"] <= 380 and 365 <= widget["y"] <= 500]
    merit_rows_by_y: dict[float, list[dict[str, Any]]] = {}
    for widget in merit_rows:
        merit_rows_by_y.setdefault(round(widget["y"], 2), []).append(widget)
    sorted_merit_rows = [row for _, row in sorted(merit_rows_by_y.items(), key=lambda item: item[0], reverse=True)]

    merits: list[dict[str, Any]] = []
    for index in range(10):
        text_value = _field_text(field_values, f"merits{index + 1}")
        rating = 0
        if index < len(sorted_merit_rows):
            row_widgets = sorted(sorted_merit_rows[index], key=lambda widget: widget["x"])
            rating = _count_track(field_values, [widget["name"] for widget in row_widgets])
        if text_value or rating:
            merits.append({"name": text_value, "rating": rating})

    flaws: list[dict[str, Any]] = []
    for index in range(1, 4):
        parsed = _parse_flaw_entry(_field_text(field_values, f"flaws{index}"))
        if parsed:
            flaws.append(parsed)

    morality_field_names = [f"humandot{index}" for index in range(1, 11)]
    morality = 7
    for index, field_name in enumerate(morality_field_names):
        if _is_checked(field_values.get(field_name)):
            morality = len(morality_field_names) - index
            break

    weapons = [_field_text(field_values, f"weap/att{index}") for index in range(1, 16)]
    weapons = [value for value in weapons if value]
    equipment = [_field_text(field_values, f"equip{index}") for index in range(1, 16)]
    equipment = [value for value in equipment if value]

    payload = {
        "sheet_type": "NWoD 1-Page Character Sheet",
        "system": "World of Darkness",
        "setting": "Mortals",
        "character_details": {
            "name": _field_text(field_values, "name"),
            "player": _field_text(field_values, "player"),
            "age": _field_text(field_values, "age"),
            "concept": _field_text(field_values, "concept"),
            "virtue": _field_text(field_values, "Virtue"),
            "vice": _field_text(field_values, "Vice"),
            "chronicle": _field_text(field_values, "chronicle"),
            "faction": _field_text(field_values, "faction"),
            "group_name": _field_text(field_values, "GN"),
        },
        "attributes": attributes,
        "skills": skills,
        "other_details": {
            "merits": merits,
            "flaws": flaws,
            "health": _count_track(field_values, [f"hdot{index}" for index in range(1, 13)]),
            "willpower": _count_track(field_values, [f"willdot{index}" for index in range(1, 11)]),
            "size": _coerce_int(field_values.get("size"), 5),
            "speed": _coerce_int(field_values.get("speed"), 0),
            "defense": _coerce_int(field_values.get("defense"), 0),
            "armor": _field_text(field_values, "armor"),
            "initiative_mod": _coerce_int(field_values.get("IM"), 0),
            "experience": _field_text(field_values, "exp", "0") or "0",
            "morality": morality,
            "weapons": weapons,
            "equipment": equipment,
        },
        "rules_reference": {
            "starting_morality": str(morality),
        },
    }

    return payload