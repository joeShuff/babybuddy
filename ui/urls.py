# -*- coding: utf-8 -*-
from django.urls import path, re_path

from babybuddy import views as babybuddy_views
from core import views as core_views
from dashboard import views as dashboard_views
from reports import urls as reports_urls

from . import views

app_name = "ui"


def entry_pages(prefix, name):
    """
    Get the list, add, update and delete pages for a kind of entry.
    """
    return [
        path(prefix + suffix, views.json_view(getattr(core_views, name + page)))
        for suffix, page in (
            ("/", "List"),
            ("/add/", "Add"),
            ("/<int:pk>/", "Update"),
            ("/<int:pk>/delete/", "Delete"),
        )
    ]


# The pages that exist in the React front end, with the path of the Django page
# they replace. Any other page opens in the classic UI.
page_patterns = [
    path("dashboard/", views.json_view(dashboard_views.Dashboard)),
    path("timeline/", views.json_view(core_views.Timeline)),
    path("children/", views.json_view(core_views.ChildList)),
    path("children/add/", views.json_view(core_views.ChildAdd)),
    path("children/<str:slug>/", views.json_view(core_views.ChildDetail)),
    path("children/<str:slug>/edit/", views.json_view(core_views.ChildUpdate)),
    path("children/<str:slug>/delete/", views.json_view(core_views.ChildDelete)),
    path(
        "children/<str:slug>/dashboard/",
        views.json_view(dashboard_views.ChildDashboard),
    ),
    *[
        path(str(report.pattern), views.json_view(report.callback.view_class))
        for report in reports_urls.urlpatterns
    ],
    *entry_pages("feedings", "Feeding"),
    path("feedings/bottle/add/", views.json_view(core_views.BottleFeedingAdd)),
    *entry_pages("changes", "DiaperChange"),
    *entry_pages("sleep", "Sleep"),
    *entry_pages("tummy-time", "TummyTime"),
    *entry_pages("pumping", "Pumping"),
    *entry_pages("medication", "Medication"),
    *entry_pages("notes", "Note"),
    *entry_pages("weight", "Weight"),
    *entry_pages("height", "Height"),
    *entry_pages("head-circumference", "HeadCircumference"),
    *entry_pages("bmi", "BMI"),
    *entry_pages("temperature", "Temperature"),
    path("timers/", views.json_view(core_views.TimerList)),
    path("timers/add/", views.json_view(core_views.TimerAdd)),
    path("timers/<int:pk>/", views.json_view(core_views.TimerDetail)),
    path("timers/<int:pk>/edit/", views.json_view(core_views.TimerUpdate)),
    path("timers/<int:pk>/delete/", views.json_view(core_views.TimerDelete)),
    path("tags/", views.json_view(core_views.TagAdminList)),
    path("tags/add/", views.json_view(core_views.TagAdminAdd)),
    path("tags/<str:slug>/", views.json_view(core_views.TagAdminDetail)),
    path("tags/<str:slug>/edit", views.json_view(core_views.TagAdminUpdate)),
    path("tags/<str:slug>/delete/", views.json_view(core_views.TagAdminDelete)),
    path("user/settings/", views.UserSettings.as_view()),
    path("user/password/", views.UserPassword.as_view()),
    path("user/add-device/", views.UserAddDevice.as_view()),
    path("users/", views.json_view(babybuddy_views.UserList)),
    path("users/add/", views.json_view(babybuddy_views.UserAdd)),
    path("users/<int:pk>/edit/", views.json_view(babybuddy_views.UserUpdate)),
    path("users/<int:pk>/unlock/", views.json_view(babybuddy_views.UserUnlock)),
    path("users/<int:pk>/delete/", views.json_view(babybuddy_views.UserDelete)),
    path("settings/", views.SiteSettings.as_view()),
    path("welcome/", views.json_view(babybuddy_views.Welcome)),
    path("login/", views.Login.as_view()),
    path("reset/", views.PasswordReset.as_view()),
    path("reset/<uidb64>/<token>/", views.PasswordResetConfirm.as_view()),
]

urlpatterns = [
    path("switch/", views.switch, name="switch"),
    path("session/", views.Session.as_view(), name="session"),
    path("layout/", views.Layout.as_view(), name="layout"),
    path("catalog/<str:language>.js", views.catalog, name="catalog"),
    path("site.webmanifest", views.Manifest.as_view(), name="manifest"),
    path("api/", views.not_found, name="api-root"),
    *[path(f"api/{page.pattern}", page.callback) for page in page_patterns],
    re_path(r"^api/", views.not_found, name="not-found"),
    path("", views.App.as_view(), name="app"),
    path("<path:path>", views.App.as_view(), name="page"),
]
