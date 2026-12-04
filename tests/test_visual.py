import asyncio

import pytest

from datastudio_mcp.browser import StudioError
from datastudio_mcp.visual import Visual


NAVIGATION = {"navItems": [
    {"page": {"pageId": "p_visible"}},
    {"page": {"pageId": "p_hidden", "hiddenFromViewer": True}},
    {"section": {"hiddenFromViewer": True, "navItems": [{"page": {"pageId": "p_in_hidden"}}]}},
    {"page": {"pageId": "89400174"}},
]}


class Tab:
    def __init__(self, url):
        self.url = url

    async def evaluate(self, script, page_id):
        return {"canvas": False}


class Session:
    def __init__(self, token):
        self.token = token
        self.shown = []

    async def show(self, page_id, hidden):
        self.shown.append((page_id, hidden))
        # The editor route shows any page; the viewer may show another URL token.
        token = page_id if hidden else self.token
        return Tab(f"https://datastudio.google.com/reporting/r/page/{token}"
                   + ("/edit" if hidden else ""))


class Studio:
    def __init__(self, token="p_visible"):
        self.session = Session(token)

    async def inventory(self):
        return {"navigation": NAVIGATION}


@pytest.mark.parametrize("page_id", ["p_hidden", "p_in_hidden"])
def test_a_page_hidden_from_viewers_is_captured_in_the_editor(page_id):
    studio = Studio()
    # The capture goes on to the canvas check (no canvas in this fake tab).
    with pytest.raises(StudioError) as caught:
        asyncio.run(Visual(studio).page_screenshot(page_id))
    assert caught.value.code == "EDITOR_NOT_READY"
    assert studio.session.shown == [(page_id, True)]


@pytest.mark.parametrize("token", ["p_visible", "p_unknown"])
def test_an_unknown_page_or_one_the_viewer_moved_away_from_is_refused(token):
    page_id = "p_unknown" if token == "p_unknown" else "89400174"
    with pytest.raises(StudioError) as caught:
        asyncio.run(Visual(Studio(token)).page_screenshot(page_id))
    assert caught.value.code == "PAGE_NOT_SHOWN"


def test_a_visible_page_under_an_older_url_token_is_captured():
    # An older report shows page 89400174 at /page/SEHDG: the capture goes on (and here
    # stops at the canvas check, past the redirect guard).
    with pytest.raises(StudioError) as caught:
        asyncio.run(Visual(Studio("SEHDG")).page_screenshot("89400174"))
    assert caught.value.code == "EDITOR_NOT_READY"
