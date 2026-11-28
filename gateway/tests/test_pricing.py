from app.pricing import Pricing, billable_half_hours, calculate_charge_satang, summarize

PRICING = Pricing(base_fee_satang=1000, rate_satang_per_kg_hour=500, max_weight_kg=5)


def test_half_hour_blocks_round_up():
    assert billable_half_hours(0) == 1
    assert billable_half_hours(60) == 1
    assert billable_half_hours(1801) == 2
    assert billable_half_hours(3 * 3600 + 30 * 60) == 7


def test_prototype_example_is_80_thb():
    # 4 kg for 3h30m: 10 + 4 * 3.5 * 5 = 80
    assert calculate_charge_satang(PRICING, 4.0, 3.5 * 3600) == 8000


def test_summary_reports_billable_minutes_and_thb():
    summary = summarize(PRICING, 2.0, 31 * 60)
    assert summary["billable_minutes"] == 60
    assert summary["amount_satang"] == 2000
    assert summary["amount_thb"] == 20.0


def test_charge_is_monotonic_in_time_and_weight():
    low = calculate_charge_satang(PRICING, 1.0, 3600)
    high = calculate_charge_satang(PRICING, 2.0, 7200)
    assert high > low
