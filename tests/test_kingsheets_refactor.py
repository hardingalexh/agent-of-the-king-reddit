from pathlib import Path

from app import app
from availability_service import AvailabilityStore
from KingSheets.character_sheet_store import CharacterSheetStore
from KingSheets.web import create_kingsheets_router


router = create_kingsheets_router(Path(__file__).resolve().parents[1] / "KingSheets", AvailabilityStore(), CharacterSheetStore())


def test_kingsheets_router_registers_expected_routes():
    router_paths = {getattr(route, "path", None) for route in router.routes if hasattr(route, "path")}
    router_paths.discard(None)

    assert "/king-sheets" in router_paths
    assert "/king-sheets/wizard" in router_paths
    assert "/king-sheets/{sheet_id}/edit" in router_paths
