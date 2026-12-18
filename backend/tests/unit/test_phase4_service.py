import uuid

from app.models.system_entry import SystemEntry
from app.services.phase4_service import build_alias_lookup, match_systems_from_terms


def _system(name: str, aliases: list[str]) -> SystemEntry:
    return SystemEntry(id=uuid.uuid4(), name=name, aliases=aliases, description=None, related_skills=[])


def test_alias_lookup_is_case_insensitive():
    system = _system("Payment Gateway", ["Stripe", "Adyen"])
    lookup = build_alias_lookup([system])
    assert lookup["payment gateway"] is system
    assert lookup["stripe"] is system
    assert lookup["ADYEN".lower()] is system


def test_match_systems_from_terms_finds_by_name_or_alias():
    payments = _system("Payment Gateway", ["Stripe", "Adyen"])
    billing = _system("Billing Engine", ["Invoicing"])
    lookup = build_alias_lookup([payments, billing])

    matched = match_systems_from_terms(["Stripe", "invoicing", "Unrelated Thing"], lookup)

    assert {s.name for s in matched} == {"Payment Gateway", "Billing Engine"}


def test_match_systems_from_terms_dedupes_repeated_hits():
    payments = _system("Payment Gateway", ["Stripe"])
    lookup = build_alias_lookup([payments])

    matched = match_systems_from_terms(["Stripe", "Payment Gateway", "stripe"], lookup)

    assert len(matched) == 1
    assert matched[0].name == "Payment Gateway"


def test_match_systems_from_terms_ignores_unknown_terms():
    payments = _system("Payment Gateway", [])
    lookup = build_alias_lookup([payments])

    matched = match_systems_from_terms(["Something Else Entirely"], lookup)

    assert matched == []
