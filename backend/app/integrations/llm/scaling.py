WORDS_PER_STORY = 150
# Floor matches the old flat lower bound: short-but-dense pages (e.g. terse
# FR/NFR tables that pack many distinct requirements into few words) should
# never score lower than what already worked well as a flat default — only
# the ceiling should grow for genuinely large documents.
MIN_STORIES = 8
MAX_STORIES = 30
BAND_WIDTH = 4


def story_count_target(page_text: str) -> tuple[int, int]:
    """Scales the suggested user-story count to the size of the source
    document instead of a flat range regardless of input length — a short
    page and a long page get proportionally different targets."""
    word_count = len(page_text.split())
    target = max(MIN_STORIES, min(MAX_STORIES, round(word_count / WORDS_PER_STORY)))
    low = max(MIN_STORIES, target - BAND_WIDTH)
    high = min(MAX_STORIES, target + BAND_WIDTH)
    return low, high
