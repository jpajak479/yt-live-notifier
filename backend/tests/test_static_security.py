"""Serwer plików frontendu nie może wydać niczego spoza katalogu static."""
import importlib
import os

import pytest
from httpx import ASGITransport, AsyncClient

import app.main as main


@pytest.fixture
def spa(tmp_path, monkeypatch):
    static = os.path.join(os.path.dirname(os.path.dirname(main.__file__)), "static")
    created = not os.path.isdir(static)
    os.makedirs(os.path.join(static, "assets"), exist_ok=True)
    index = os.path.join(static, "index.html")
    if created:
        with open(index, "w") as handle:
            handle.write("INDEX")
    yield importlib.reload(main).app
    if created:
        os.remove(index)
        os.rmdir(os.path.join(static, "assets"))
        os.rmdir(static)
        importlib.reload(main)


@pytest.mark.asyncio
@pytest.mark.parametrize("path", ["/%2e%2e/app/config.py", "//etc/hostname", "/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/etc/hostname"])
async def test_paths_outside_static_return_the_frontend(spa, path):
    async with AsyncClient(transport=ASGITransport(app=spa), base_url="http://test") as client:
        response = await client.get("http://test" + path)
    with open(os.path.join(os.path.dirname(os.path.dirname(main.__file__)), "static", "index.html")) as handle:
        assert response.text == handle.read()
