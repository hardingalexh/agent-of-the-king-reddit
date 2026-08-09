from __future__ import annotations

from io import BytesIO
import re
from typing import Any
from pathlib import Path
from xml.sax.saxutils import escape

from pypdf import PdfReader, PdfWriter


def _clean_text(value: Any, default: str = "—") -> str:
    text = str(value or "").strip()
    return text or default


def _coerce_int(value: Any, default: int = 0) -> int:
    try:
        text = str(value or "").strip()
        return int(text) if text else default
    except (TypeError, ValueError):
        return default


def _clean_lines(values: Any, default: str = "—") -> str:
    if not isinstance(values, list):
        text = _clean_text(values, "")
        return text or default

    lines: list[str] = []
    for item in values:
        if isinstance(item, dict):
            label = _clean_text(item.get("name"), "")
            rating = item.get("rating")
            category = _clean_text(item.get("category"), "")
            description = _clean_text(item.get("description"), "")
            parts = [part for part in [label] if part]
            if rating not in (None, "", 0):
                parts.append(f"({rating})")
            if category and category.lower() not in {label.lower()}:
                parts.append(f"[{category}]")
            if description and description not in parts:
                parts.append(f"- {description}")
            line = " ".join(parts).strip()
        else:
            line = _clean_text(item, "")
        if line:
            lines.append(line)

    return "<br/>".join(escape(line) for line in lines) if lines else default


def _compute_derived_values(payload: dict[str, Any]) -> dict[str, int]:
    attributes = payload.get("attributes") if isinstance(payload.get("attributes"), dict) else {}
    physical = attributes.get("physical") if isinstance(attributes.get("physical"), dict) else {}
    mental = attributes.get("mental") if isinstance(attributes.get("mental"), dict) else {}
    social = attributes.get("social") if isinstance(attributes.get("social"), dict) else {}
    other_details = payload.get("other_details") if isinstance(payload.get("other_details"), dict) else {}

    stamina = int(str(physical.get("stamina", 0) or 0).strip() or 0)
    strength = int(str(physical.get("strength", 0) or 0).strip() or 0)
    dexterity = int(str(physical.get("dexterity", 0) or 0).strip() or 0)
    wits = int(str(mental.get("wits", 0) or 0).strip() or 0)
    resolve = int(str(mental.get("resolve", 0) or 0).strip() or 0)
    composure = int(str(social.get("composure", 0) or 0).strip() or 0)
    size = int(str(other_details.get("size", 5) or 5).strip() or 5)

    return {
        "health": stamina + size,
        "willpower": resolve + composure,
        "speed": strength + dexterity + 5,
        "defense": min(dexterity, wits),
        "initiative_mod": dexterity + composure,
    }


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
        widgets.append({
            "name": str(name),
            "ft": str(obj.get("/FT") or ""),
            "x": x1,
            "y": y1,
            "x2": x2,
            "y2": y2,
        })
    return widgets


def _set_checkbox(field_values: dict[str, Any], field_name: str, checked: bool) -> None:
    field_values[field_name] = "/Yes" if checked else "/Off"


def _set_track(field_values: dict[str, Any], field_names: list[str], value: int) -> None:
    filled = max(0, min(_coerce_int(value, 0), len(field_names)))
    for index, field_name in enumerate(field_names):
        _set_checkbox(field_values, field_name, index < filled)


def _set_row_track(field_values: dict[str, Any], widgets: list[dict[str, Any]], x_min: float, x_max: float, y_min: float, y_max: float, value: int) -> None:
    row_widgets = [widget for widget in widgets if x_min <= widget["x"] <= x_max and y_min <= widget["y"] <= y_max and widget["name"].startswith("dot")]
    row_widgets.sort(key=lambda widget: (widget["y"], widget["x"]))
    y_groups: dict[float, list[dict[str, Any]]] = {}
    for widget in row_widgets:
        y_key = round(widget["y"], 2)
        y_groups.setdefault(y_key, []).append(widget)
    for row in y_groups.values():
        row.sort(key=lambda widget: widget["x"])
        _set_track(field_values, [widget["name"] for widget in row], value)


def _set_tiered_tracks(field_values: dict[str, Any], widgets: list[dict[str, Any]], value_rows: list[list[int]], y_threshold: float) -> None:
    top_widgets = [widget for widget in widgets if widget["name"].startswith("dot") and widget["y"] >= y_threshold]
    y_groups: dict[float, list[dict[str, Any]]] = {}
    for widget in top_widgets:
        y_key = round(widget["y"], 2)
        y_groups.setdefault(y_key, []).append(widget)

    rows = sorted(y_groups.items(), key=lambda item: item[0], reverse=True)
    for row_index, (_, row_widgets) in enumerate(rows):
        row_widgets.sort(key=lambda widget: widget["x"])
        grouped = [row_widgets[index:index + 5] for index in range(0, len(row_widgets), 5)]
        if row_index >= len(value_rows):
            break
        for group_index, group in enumerate(grouped[:len(value_rows[row_index])]):
            _set_track(field_values, [widget["name"] for widget in group], value_rows[row_index][group_index])


def _set_text(field_values: dict[str, Any], field_name: str, value: Any) -> None:
    field_values[field_name] = _clean_text(value, "") if value not in (None, "") else ""


def build_character_sheet_pdf(payload: dict[str, Any]) -> tuple[bytes, str]:
    character_details = payload.get("character_details") if isinstance(payload.get("character_details"), dict) else {}
    attributes = payload.get("attributes") if isinstance(payload.get("attributes"), dict) else {}
    mental = attributes.get("mental") if isinstance(attributes.get("mental"), dict) else {}
    physical = attributes.get("physical") if isinstance(attributes.get("physical"), dict) else {}
    social = attributes.get("social") if isinstance(attributes.get("social"), dict) else {}
    skills = payload.get("skills") if isinstance(payload.get("skills"), dict) else {}
    other_details = payload.get("other_details") if isinstance(payload.get("other_details"), dict) else {}

    display_name = _clean_text(character_details.get("name"), "")
    concept = _clean_text(character_details.get("concept"), "")
    title = display_name if display_name != "—" else concept if concept != "—" else "World of Darkness Character Sheet"
    filename_root = "-".join(part for part in [title, concept] if part and part != "—") or "character-sheet"
    filename = re.sub(r"[^a-z0-9_-]+", "-", filename_root.lower()).strip("-") or "character-sheet"
    filename = f"{filename}.pdf"

    template_path = Path(__file__).resolve().parent / "Systems" / "World of Darkness" / "Mortals" / "NWoD1-Page_Editable.pdf"
    reader = PdfReader(str(template_path))
    writer = PdfWriter()
    writer.clone_document_from_reader(reader)
    writer.set_need_appearances_writer()

    field_values: dict[str, Any] = {}

    for key in ["age", "name", "player", "concept", "Virtue", "Vice", "chronicle", "GN", "faction", "size", "speed", "defense", "armor", "IM", "exp"]:
        if key in character_details:
            _set_text(field_values, key, character_details.get(key))

    _set_text(field_values, "name", character_details.get("name", ""))
    _set_text(field_values, "player", character_details.get("player", ""))
    _set_text(field_values, "age", character_details.get("age", ""))
    _set_text(field_values, "concept", character_details.get("concept", ""))
    _set_text(field_values, "Virtue", character_details.get("virtue", ""))
    _set_text(field_values, "Vice", character_details.get("vice", ""))
    _set_text(field_values, "chronicle", character_details.get("chronicle", ""))
    _set_text(field_values, "GN", character_details.get("group_name", ""))
    _set_text(field_values, "faction", character_details.get("faction", ""))

    derived = _compute_derived_values(payload)
    rules_reference = payload.get("rules_reference") if isinstance(payload.get("rules_reference"), dict) else {}
    _set_text(field_values, "size", other_details.get("size") or "5")
    _set_text(field_values, "speed", derived["speed"])
    _set_text(field_values, "defense", derived["defense"])
    _set_text(field_values, "armor", other_details.get("armor", ""))
    _set_text(field_values, "IM", derived["initiative_mod"])
    _set_text(field_values, "exp", other_details.get("experience") or "0")

    morality = _clean_text(other_details.get("morality"), _clean_text(rules_reference.get("starting_morality"), "7"))

    attr_order = [
        [
            _coerce_int(physical.get("strength"), 0),
            _coerce_int(social.get("presence"), 0),
            _coerce_int(mental.get("intelligence"), 0),
        ],
        [
            _coerce_int(physical.get("dexterity"), 0),
            _coerce_int(social.get("manipulation"), 0),
            _coerce_int(mental.get("wits"), 0),
        ],
        [
            _coerce_int(physical.get("stamina"), 0),
            _coerce_int(social.get("composure"), 0),
            _coerce_int(mental.get("resolve"), 0),
        ],
    ]

    top_attribute_widgets = [widget for widget in _widget_groups(reader) if widget["name"].startswith("dot") and widget["x"] >= 180 and widget["y"] >= 560]
    top_attribute_rows: dict[float, list[dict[str, Any]]] = {}
    for widget in top_attribute_widgets:
        top_attribute_rows.setdefault(round(widget["y"], 2), []).append(widget)
    for row_index, (_, row_widgets) in enumerate(sorted(top_attribute_rows.items(), key=lambda item: item[0], reverse=True)):
        row_widgets.sort(key=lambda widget: widget["x"])
        for category_index, category_widgets in enumerate([row_widgets[0:5], row_widgets[5:10], row_widgets[10:15]]):
            _set_track(field_values, [widget["name"] for widget in category_widgets], attr_order[row_index][category_index])

    mental_order = ["academics", "computer", "crafts", "investigation", "medicine", "occult", "politics", "science"]
    physical_order = ["athletics", "brawl", "drive", "firearms", "larceny", "stealth", "survival", "weaponry"]
    social_order = ["animal_ken", "empathy", "expression", "intimidation", "persuasion", "socialize", "streetwise", "subterfuge"]
    skill_sections = [
        ("mental", mental_order, skills.get("mental") if isinstance(skills.get("mental"), dict) else {}),
        ("physical", physical_order, skills.get("physical") if isinstance(skills.get("physical"), dict) else {}),
        ("social", social_order, skills.get("social") if isinstance(skills.get("social"), dict) else {}),
    ]

    ability_rows = [widget for widget in _widget_groups(reader) if widget["name"].startswith("dot") and 180 <= widget["x"] <= 220 and widget["y"] < 560]
    ability_rows_by_y: dict[float, list[dict[str, Any]]] = {}
    for widget in ability_rows:
        ability_rows_by_y.setdefault(round(widget["y"], 2), []).append(widget)
    sorted_ability_rows = [row for _, row in sorted(ability_rows_by_y.items(), key=lambda item: item[0], reverse=True)]
    ability_index = 0

    for section_name, order, section_values in skill_sections:
        for skill_key in order:
            if ability_index >= len(sorted_ability_rows):
                break
            row_widgets = sorted(sorted_ability_rows[ability_index], key=lambda widget: widget["x"])
            _set_track(field_values, [widget["name"] for widget in row_widgets], _coerce_int(section_values.get(skill_key), 0))
            ability_index += 1

    merits = other_details.get("merits") if isinstance(other_details.get("merits"), list) else []
    flaws = other_details.get("flaws") if isinstance(other_details.get("flaws"), list) else []
    merit_field_names = [f"merits{index}" for index in range(1, 11)]
    flaw_field_names = [f"flaws{index}" for index in range(1, 4)]
    merit_rows = [widget for widget in _widget_groups(reader) if widget["name"].startswith("dot") and 340 <= widget["x"] <= 380 and 365 <= widget["y"] <= 500]
    merit_rows_by_y: dict[float, list[dict[str, Any]]] = {}
    for widget in merit_rows:
        merit_rows_by_y.setdefault(round(widget["y"], 2), []).append(widget)
    sorted_merit_rows = [row for _, row in sorted(merit_rows_by_y.items(), key=lambda item: item[0], reverse=True)]
    for index, item in enumerate(merits[:10]):
        if isinstance(item, dict):
            _set_text(field_values, merit_field_names[index], item.get("name", ""))
            _set_track(field_values, [widget["name"] for widget in sorted(sorted_merit_rows[index], key=lambda widget: widget["x"])] if index < len(sorted_merit_rows) else [], _coerce_int(item.get("rating"), 0))
        else:
            _set_text(field_values, merit_field_names[index], item)

    for index, item in enumerate(flaws[:3]):
        if isinstance(item, dict):
            pieces = [_clean_text(item.get("name"), "")]
            category = _clean_text(item.get("category"), "")
            description = _clean_text(item.get("description"), "")
            if category:
                pieces.append(f"[{category}]")
            if description:
                pieces.append(description)
            _set_text(field_values, flaw_field_names[index], " ".join(part for part in pieces if part and part != "—"))
        else:
            _set_text(field_values, flaw_field_names[index], item)

    _set_text(field_values, "size", other_details.get("size") or "5")
    _set_text(field_values, "speed", derived["speed"])
    _set_text(field_values, "defense", derived["defense"])
    _set_text(field_values, "armor", other_details.get("armor", ""))
    _set_text(field_values, "IM", derived["initiative_mod"])
    _set_text(field_values, "exp", other_details.get("experience") or "0")

    weapon_fields = [f"weap/att{index}" for index in range(1, 16)]
    equipment_fields = [f"equip{index}" for index in range(1, 16)]
    weapons = other_details.get("weapons") if isinstance(other_details.get("weapons"), list) else []
    equipment = other_details.get("equipment") if isinstance(other_details.get("equipment"), list) else []
    for index, value in enumerate(weapons[:15]):
        _set_text(field_values, weapon_fields[index], value)
    for index, value in enumerate(equipment[:15]):
        _set_text(field_values, equipment_fields[index], value)

    _set_track(field_values, [f"hdot{index}" for index in range(1, 13)], derived["health"])
    _set_track(field_values, [f"willdot{index}" for index in range(1, 11)], derived["willpower"])
    morality_value = max(1, min(_coerce_int(morality, 0), 10))
    morality_field_names = [f"humandot{index}" for index in range(1, 11)]
    for field_name in morality_field_names:
        _set_checkbox(field_values, field_name, False)
    target_index = len(morality_field_names) - morality_value
    if 0 <= target_index < len(morality_field_names):
        _set_checkbox(field_values, morality_field_names[target_index], True)
    for index in range(1, 11):
        _set_checkbox(field_values, f"check{index}", False)
        if f"humanity{index}" in field_values or True:
            _set_text(field_values, f"humanity{index}", "")

    writer.update_page_form_field_values(writer.pages[0], field_values)

    buffer = BytesIO()
    writer.write(buffer)
    return buffer.getvalue(), filename