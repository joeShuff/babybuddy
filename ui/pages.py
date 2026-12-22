# -*- coding: utf-8 -*-
from django.urls import get_script_prefix, resolve, reverse

COOKIE_NAME = "babybuddy_ui"
NEW = "new"


def prefers_new_ui(request):
    """
    Whether the React front end was chosen on this device.
    """
    return request.COOKIES.get(COOKIE_NAME) == NEW


def has_page(path):
    """
    Whether the React front end has the page at a path, e.g. "/dashboard/".
    That is the case if there is data for it in `ui.urls.page_patterns`.
    """
    api_root = "/" + reverse("ui:api-root").removeprefix(get_script_prefix())
    match = resolve(api_root + path.lstrip("/"))
    return match.url_name not in ("api-root", "not-found")


def with_query(request, path):
    query = request.META.get("QUERY_STRING")
    return f"{path}?{query}" if query else path
