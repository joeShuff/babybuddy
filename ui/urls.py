# -*- coding: utf-8 -*-
from django.urls import path, re_path

from dashboard import views as dashboard_views

from . import views

app_name = "ui"

# The pages that exist in the React front end, with the path of the Django page
# they replace. Any other page opens in the classic UI.
page_patterns = [
    path("dashboard/", views.json_view(dashboard_views.Dashboard)),
    path(
        "children/<str:slug>/dashboard/",
        views.json_view(dashboard_views.ChildDashboard),
    ),
]

urlpatterns = [
    path("switch/", views.switch, name="switch"),
    path("session/", views.Session.as_view(), name="session"),
    path("catalog/<str:language>.js", views.catalog, name="catalog"),
    path("site.webmanifest", views.Manifest.as_view(), name="manifest"),
    path("api/", views.not_found, name="api-root"),
    *[path(f"api/{page.pattern}", page.callback) for page in page_patterns],
    re_path(r"^api/", views.not_found, name="not-found"),
    path("", views.App.as_view(), name="app"),
    path("<path:path>", views.App.as_view(), name="page"),
]
