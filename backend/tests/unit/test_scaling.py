from app.integrations.llm.scaling import story_count_target


def test_short_document_uses_the_floor_range():
    low, high = story_count_target("word " * 100)
    assert (low, high) == (8, 12)


def test_never_scores_below_the_floor_even_for_dense_short_text():
    # A short but requirement-dense page (e.g. terse FR/NFR tables) should
    # not score lower than the floor just because it has few words.
    low, high = story_count_target("FR-1.1| requirement text| P1\n" * 5)
    assert low == 8


def test_large_document_scales_up_toward_the_ceiling():
    low, high = story_count_target("word " * 20000)
    assert (low, high) == (26, 30)


def test_range_never_exceeds_the_ceiling():
    low, high = story_count_target("word " * 1_000_000)
    assert high == 30
    assert low <= high
