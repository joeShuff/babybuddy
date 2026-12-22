# -*- coding: utf-8 -*-
from django.shortcuts import redirect
from django.urls import reverse

from .pages import has_page, prefers_new_ui, with_query


class NewUiMiddleware:
    """
    Opens a page in the React front end instead of its Django template, when
    that front end is chosen on this device and it has the page.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if (
            request.method == "GET"
            and prefers_new_ui(request)
            and has_page(request.path_info)
        ):
            path = reverse("ui:app") + request.path_info.lstrip("/")
            return redirect(with_query(request, path))
        return self.get_response(request)
