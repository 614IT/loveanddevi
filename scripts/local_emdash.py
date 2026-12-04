from http.cookiejar import CookieJar
import json
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPCookieProcessor, Request, build_opener


class LocalEmDash:
    def __init__(self, url):
        target = urlsplit(url)
        if (target.scheme != "http" or target.hostname not in ("localhost", "127.0.0.1", "::1")
                or target.username or target.password or target.path not in ("", "/")
                or target.query or target.fragment):
            raise ValueError("Use the local Astro dev server URL.")
        self.base = url.rstrip("/") + "/_emdash/api"
        self.opener = build_opener(HTTPCookieProcessor(CookieJar()))
        self.request("/auth/dev-bypass", "POST", {})

    def request(self, path, method="GET", body=None, missing_ok=False):
        request = Request(self.base + path, method=method, headers={
            "Content-Type": "application/json", "X-EmDash-Request": "1",
        }, data=None if body is None else json.dumps(body).encode())
        try:
            with self.opener.open(request, timeout=30) as response:
                return json.load(response)["data"]
        except HTTPError as error:
            if missing_ok and error.code == 404:
                return None
            payload = json.load(error).get("error", {})
            message = payload.get("message", error.reason)
            if payload.get("details"):
                message = f"{message} {payload['details']}"
            raise RuntimeError(f"{method} {path}: {error.code} {message}") from error
