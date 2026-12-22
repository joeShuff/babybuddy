# -*- coding: utf-8 -*-
from django.contrib.auth import views as auth_views
from django.urls import path, re_path

from babybuddy import views as babybuddy_views
from core import urls as core_urls
from dashboard import urls as dashboard_urls
from reports import urls as reports_urls

from . import views

app_name = "ui"

# The JSON version of each page has the path of the page, after `api/`.
page_patterns = [
    path(str(pattern.pattern), views.json_view(pattern.callback.view_class))
    for urls in (core_urls, dashboard_urls, reports_urls)
    for pattern in urls.urlpatterns
]

api_patterns = [
    path("session/", views.Session.as_view(), name="session"),
    path("login/", views.Login.as_view()),
    path("logout/", views.json_view(babybuddy_views.LogoutView)),
    path("reset/", views.PasswordReset.as_view(), name="password-reset"),
    path("reset/<uidb64>/<token>/", views.PasswordResetConfirm.as_view()),
    path("users/", views.json_view(babybuddy_views.UserList)),
    path("users/add/", views.json_view(babybuddy_views.UserAdd)),
    path("users/<int:pk>/edit/", views.json_view(babybuddy_views.UserUpdate)),
    path("users/<int:pk>/unlock/", views.json_view(babybuddy_views.UserUnlock)),
    path("users/<int:pk>/delete/", views.json_view(babybuddy_views.UserDelete)),
    path("user/password/", views.UserPassword.as_view()),
    path("user/settings/", views.UserSettings.as_view()),
    path("user/add-device/", views.UserAddDevice.as_view()),
    path("settings/", views.SiteSettings.as_view()),
    *page_patterns,
]

urlpatterns = [
    path("switch/", views.switch, name="switch"),
    path("catalog/<str:language>.js", views.catalog, name="catalog"),
    path("site.webmanifest", views.Manifest.as_view(), name="manifest"),
    path("api/", views.not_found, name="api-root"),
    *[
        path(f"api/{pattern.pattern}", pattern.callback, name=pattern.name)
        for pattern in api_patterns
    ],
    re_path(r"^api/", views.not_found),
    path("", views.App.as_view(), name="app"),
    path("<path:path>", views.App.as_view(), name="page"),
]
