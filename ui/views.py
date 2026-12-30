# -*- coding: utf-8 -*-
"""
Serves the React front end and the data it needs.

The data views extend the views of the Django pages, so permissions, filters,
validation and success messages are shared. Only the response changes, from a
rendered template to JSON.
"""

import gettext
import json

from django.conf import settings
from django.contrib import messages
from django.contrib.auth import (
    get_user_model,
    update_session_auth_hash,
)
from django.contrib.auth.views import (
    LoginView,
    PasswordResetConfirmView,
    PasswordResetView,
    redirect_to_login,
)
from django.core.exceptions import PermissionDenied
from django.http import Http404, HttpResponse, HttpResponseRedirect, JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import redirect
from django.urls import get_script_prefix, reverse, reverse_lazy
from django.utils import translation
from django.utils.cache import add_never_cache_headers, patch_cache_control
from django.utils.http import url_has_allowed_host_and_scheme
from django.utils.translation import gettext as _
from django.views.decorators.http import require_POST
from django.views.generic.base import TemplateView, View
from django.views.generic.edit import FormMixin, FormView

from dbsettings import forms as dbsettings_forms
from dbsettings import loading as dbsettings_loading
from dbsettings.views import site_settings
from django_filters.views import FilterView
from qr_code.templatetags.qr_code import qr_from_text

from babybuddy import forms as babybuddy_forms
from babybuddy import views as babybuddy_views
from babybuddy.mixins import LoginRequiredMixin
from babybuddy.templatetags.babybuddy import (
    get_current_locale,
    user_is_locked,
    version_string,
)
from core import forms as core_forms
from core import models
from core import views as core_views
from dashboard import views as dashboard_views
from reports import views as reports_views

from . import cards, quick
from .models import HomeLayout
from .pages import COOKIE_NAME, NEW, has_page, with_query
from .serializers import (
    client_path,
    format_date,
    format_time,
    serialize_child,
    serialize_errors,
    serialize_field,
    serialize_figure,
    serialize_form,
    serialize_row,
    serialize_tags,
    time_ago,
)

# The first part of the path of the pages for people who are not signed in.
PUBLIC = ("login", "reset")


class App(TemplateView):
    """
    The page that loads the React app. Pages it does not have yet are opened in
    the classic UI.
    """

    template_name = "ui/app.html"

    def get(self, request, *args, path="", **kwargs):
        if path and not has_page(f"/{path}"):
            return redirect(with_query(request, get_script_prefix() + path.lstrip("/")))
        self.is_public = path.split("/")[0] in PUBLIC
        if not self.is_public and not request.user.is_authenticated:
            return redirect_to_login(request.get_full_path())
        if path == "login/" and request.user.is_authenticated:
            return redirect("ui:app")
        return super().get(request, *args, **kwargs)

    def get_context_data(self, **kwargs):
        root = get_script_prefix()
        return super().get_context_data(
            config={
                "root": root,
                "base": reverse("ui:app"),
                "api": reverse("ui:api-root"),
                "locale": get_current_locale(),
                # Other pages get the token with the session.
                "csrf": get_token(self.request) if self.is_public else None,
            },
            catalog_version=version_string(),
            **kwargs,
        )


class Manifest(TemplateView):
    template_name = "ui/site.webmanifest"
    content_type = "application/manifest+json"


def not_found(request, *args, **kwargs):
    return JsonResponse({"messages": []}, status=404)


@require_POST
def switch(request):
    """
    Remember which front end to use on this device and go there.
    """
    new = request.POST.get("ui") == NEW
    # Both front ends use the same paths, so stay on the current page if it is in
    # the front end that was chosen.
    path = request.POST.get("path", "/")
    if not url_has_allowed_host_and_scheme(path, allowed_hosts=None) or (
        new and not has_page(path.split("?")[0])
    ):
        path = "/"
    base = reverse("ui:app") if new else get_script_prefix()
    response = HttpResponseRedirect(base + path.lstrip("/"))
    if new:
        response.set_cookie(
            COOKIE_NAME,
            NEW,
            max_age=60 * 60 * 24 * 365,
            httponly=True,
            samesite="Lax",
            secure=settings.SESSION_COOKIE_SECURE,
        )
    else:
        response.delete_cookie(COOKIE_NAME)
    return response


def catalog(request, language):
    """
    Get the translations used by the Django templates as a script.
    """
    strings = gettext.translation(
        "django",
        localedir=settings.LOCALE_PATHS[0],
        languages=[translation.to_locale(language)],
        fallback=True,
    )
    entries = {
        key: value
        for key, value in getattr(strings, "_catalog", {}).items()
        if isinstance(key, str) and key and value
    }
    response = HttpResponse(
        f"window.BABY_BUDDY_CATALOG = {json.dumps(entries)};",
        content_type="text/javascript; charset=utf-8",
    )
    patch_cache_control(response, public=True, max_age=60 * 60 * 24)
    return response


class JsonMixin:
    """
    Turns the responses of a view in to JSON:
      - pages become the result of `get_payload`,
      - redirects become a front end path to go to, and
      - messages are included, to be shown by the front end.
    """

    # The id of the entry that was added, to edit it or to undo it.
    saved = None

    def dispatch(self, request, *args, **kwargs):
        try:
            response = super().dispatch(request, *args, **kwargs)
        except PermissionDenied as error:
            response = self.json({"detail": str(error)}, status=403)
        except Http404:
            response = self.json({}, status=404)
        if isinstance(response, HttpResponseRedirect):
            data = {"redirect": client_path(response.url)}
            if self.saved:
                data["saved"] = self.saved
            json_response = self.json(data)
            json_response.cookies = response.cookies
            response = json_response
        add_never_cache_headers(response)
        return response

    def json(self, data, status=200):
        return JsonResponse(
            {
                **data,
                "messages": [
                    {"level": message.level_tag, "text": str(message)}
                    for message in messages.get_messages(self.request)
                ],
            },
            status=status,
        )

    def handle_no_permission(self):
        status = 403 if self.request.user.is_authenticated else 401
        return self.json({}, status=status)

    def render_to_response(self, context, **response_kwargs):
        return self.json(self.get_payload(context))

    def get_payload(self, context):
        return {}

    def child_payload(self):
        return serialize_child(self.request, self.object, size=300)


class ListMixin(JsonMixin):
    def get_queryset(self):
        queryset = super().get_queryset()
        if hasattr(self.model, "child"):
            queryset = queryset.select_related("child")
        if hasattr(self.model, "tags"):
            queryset = queryset.prefetch_related("tags")
        return queryset

    def get_payload(self, context):
        page = context["page_obj"]
        return {
            "rows": [
                serialize_row(self.request, instance)
                for instance in context["object_list"]
            ],
            "filters": [
                serialize_field(self.request, field) for field in context["filter"].form
            ],
            "unique_child": context.get("unique_child", False),
            "page": page.number if page else 1,
            "pages": page.paginator.num_pages if page else 1,
        }


class JsonFormMixin(JsonMixin):
    def get_form(self, form_class=None):
        form = super().get_form(form_class)
        if self.is_add(form) and not form.is_bound:
            form.initial.update(quick.get_initial(form, self.request))
        return form

    def get_form_kwargs(self):
        kwargs = super().get_form_kwargs()
        if "data" in kwargs and "quick" in self.request.GET:
            unbound = self.get_form_class()(
                **{
                    key: dict(value) if key == "initial" else value
                    for key, value in kwargs.items()
                    if key not in ("data", "files")
                }
            )
            if self.is_add(unbound):
                unbound.initial.update(quick.get_initial(unbound, self.request))
                kwargs["data"] = quick.fill_in(self.request, unbound, kwargs["data"])
        return kwargs

    @staticmethod
    def is_add(form):
        return isinstance(form, core_forms.CoreModelForm) and not form.instance.pk

    def form_valid(self, form):
        is_add = self.is_add(form)
        response = super().form_valid(form)
        if is_add:
            self.saved = form.instance.pk
        return response

    def render_to_response(self, context, **response_kwargs):
        form = context.get("form")
        if form is not None and form.is_bound:
            return self.json({"errors": serialize_errors(form)}, status=422)
        return self.json(self.get_payload(context))

    def get_payload(self, context):
        instance = context.get("object")
        payload = {
            "form": serialize_form(self.request, context["form"]),
            "object": str(instance) if instance else None,
        }
        if isinstance(instance, models.Tag):
            payload["items"] = getattr(instance, "core_tagged_items__count", 0)
        if isinstance(instance, get_user_model()):
            payload["locked"] = user_is_locked(instance)
        return payload


class DetailMixin(JsonMixin):
    payload = None

    def get_payload(self, context):
        return self.payload(self, context)


def _timeline_payload(view, context):
    return {
        "date_text": format_date(context["date"].date()),
        "previous": context["date_previous"].date().isoformat(),
        "next": (
            context["date_next"].date().isoformat() if "date_next" in context else None
        ),
        "events": [
            {
                "type": event["model_name"],
                "event": event.get("event", ""),
                "details": event.get("details", []),
                "time": format_time(event["time"]),
                "since": time_ago(event["time"]),
                "duration": event.get("duration"),
                "since_previous": event.get("time_since_prev"),
                "edit_path": client_path(event["edit_link"]),
                "tags": serialize_tags(event["tags"]),
            }
            for event in context["timeline_objects"]
        ],
    }


def _child_payload(view, context):
    return {"child": view.child_payload(), **_timeline_payload(view, context)}


def _dashboard_payload(view, context):
    return {
        "children": [
            serialize_child(view.request, child, size=300)
            for child in context["objects"]
        ],
        "cards": cards.get_cards(view.request),
    }


def _child_dashboard_payload(view, context):
    return {
        "child": view.child_payload(),
        "cards": cards.get_cards(view.request, view.object),
    }


def _timer_payload(view, context):
    return {
        "timer": {
            **cards.serialize_timer(view.object),
            "started_at": format_date(view.object.start),
        }
    }


# The number of tagged items, by the front end path of the list.
TAGGED = {
    "measurements": {
        "bmi": "bmi",
        "head-circumference": "headcircumference",
        "height": "height",
        "temperature": "temperature",
        "weight": "weight",
    },
    "activities": {
        "changes": "diaperchange",
        "feedings": "feeding",
        "pumping": "pumping",
        "sleep": "sleep",
        "tummy-time": "tummytime",
    },
}


def _tag_payload(view, context):
    tag = view.object
    return {
        "tag": {"id": tag.pk, "slug": tag.slug, **serialize_tags([tag])[0]},
        **{
            group: [
                {"path": f"/{path}/", "count": getattr(tag, f"{name}__count")}
                for path, name in items.items()
            ]
            for group, items in TAGGED.items()
        },
    }


PAYLOADS = {
    core_views.ChildDetail: _child_payload,
    core_views.Timeline: _timeline_payload,
    core_views.TimerDetail: _timer_payload,
    core_views.TagAdminDetail: _tag_payload,
    dashboard_views.Dashboard: _dashboard_payload,
    dashboard_views.ChildDashboard: _child_dashboard_payload,
    reports_views.ChildReportList: lambda view, context: {
        "child": view.child_payload()
    },
}


class ReportMixin(JsonMixin):
    def get_payload(self, context):
        return {
            "child": self.child_payload(),
            "figure": serialize_figure(context["js"]) if "js" in context else None,
        }


def json_view(view_class):
    """
    Create the JSON version of a class based view for a page.
    """
    if view_class in PAYLOADS:
        mixin = DetailMixin
    elif issubclass(view_class, FilterView):
        mixin = ListMixin
    elif issubclass(view_class, FormMixin):
        mixin = JsonFormMixin
    elif view_class.__module__ == reports_views.__name__:
        mixin = ReportMixin
    else:
        mixin = JsonMixin
    return type(
        f"Json{view_class.__name__}",
        (mixin, view_class),
        {"payload": staticmethod(PAYLOADS.get(view_class))},
    ).as_view()


class Session(JsonMixin, LoginRequiredMixin, View):
    """
    What the app needs on every page: the user, their permissions, children
    and timers.
    """

    def get(self, request):
        user = request.user
        return self.json(
            {
                "csrf": get_token(request),
                "user": {
                    "name": user.get_full_name() or user.get_username(),
                    "is_staff": user.is_staff,
                },
                "permissions": self.get_permissions(user),
                "children": [
                    {
                        **serialize_child(request, child),
                        "habits": quick.get_habits(user, child),
                    }
                    for child in models.Child.objects.all()
                ],
                "timers": (
                    [
                        cards.serialize_timer(timer)
                        for timer in models.Timer.objects.select_related(
                            "child", "user"
                        )
                    ]
                    if user.has_perm("core.view_timer")
                    else []
                ),
                "layout": HomeLayout.get_for(user),
                "refresh": user.settings.dashboard_refresh_rate_milliseconds,
                "version": version_string(),
            }
        )

    @staticmethod
    def get_permissions(user):
        names = [
            f"core.{action}_{model}"
            for action in ("view", "add", "change", "delete")
            for model in (
                "bmi",
                "child",
                "diaperchange",
                "feeding",
                "headcircumference",
                "height",
                "medication",
                "note",
                "pumping",
                "sleep",
                "tag",
                "temperature",
                "timer",
                "tummytime",
                "weight",
            )
        ]
        names += ["admin.add_user", "admin.change_user", "admin.delete_user"]
        return [name for name in names if user.has_perm(name)]


class Layout(JsonMixin, LoginRequiredMixin, View):
    """
    Saves how the user arranged the home page. The front end knows the sections
    and ignores any other, so only the size is checked here.
    """

    MAX_SECTIONS = 100
    MAX_LENGTH = 50

    def post(self, request):
        layout = {part: request.POST.getlist(part) for part in HomeLayout.PARTS}
        for ids in layout.values():
            if len(ids) > self.MAX_SECTIONS or any(
                len(section) > self.MAX_LENGTH for section in ids
            ):
                return self.json({}, status=400)
        HomeLayout.objects.update_or_create(
            user=request.user, defaults={"layout": layout}
        )
        return self.json({})


class Login(JsonFormMixin, LoginView):
    pass


class PasswordReset(JsonFormMixin, PasswordResetView):
    success_url = reverse_lazy("babybuddy:password_reset_done")


class PasswordResetConfirm(JsonFormMixin, PasswordResetConfirmView):
    success_url = reverse_lazy("babybuddy:password_reset_complete")

    def get_payload(self, context):
        if not context["validlink"]:
            return {"form": None, "object": None}
        return super().get_payload(context)


class UserPassword(JsonFormMixin, LoginRequiredMixin, FormView):
    form_class = babybuddy_forms.UserPasswordForm
    success_url = reverse_lazy("babybuddy:user-password")

    def get_form_kwargs(self):
        return {"user": self.request.user, **super().get_form_kwargs()}

    def form_valid(self, form):
        update_session_auth_hash(self.request, form.save())
        messages.success(self.request, _("Password updated."))
        return super().form_valid(form)


class UserSettings(JsonMixin, babybuddy_views.UserSettings):
    def get(self, request):
        return self.json(
            {
                "user": serialize_form(
                    request, self.form_user_class(instance=request.user)
                ),
                "settings": serialize_form(
                    request, self.form_settings_class(instance=request.user.settings)
                ),
                "api_key": str(request.user.settings.api_key()),
            }
        )

    def post(self, request):
        if "api_key_regenerate" not in request.POST:
            errors = {}
            for form in (
                self.form_user_class(instance=request.user, data=request.POST),
                self.form_settings_class(
                    instance=request.user.settings, data=request.POST
                ),
            ):
                errors.update(serialize_errors(form))
            if errors:
                request.user.refresh_from_db()
                return self.json({"errors": errors}, status=422)
        response = super().post(request)
        if response.status_code == 204:
            # Saved. The front end loads again to change the language, so leave
            # the message to be shown after that.
            cookies = response.cookies
            response = JsonResponse({"redirect": client_path(request.path)})
            response.cookies = cookies
        return response


class UserAddDevice(JsonMixin, babybuddy_views.UserAddDevice):
    def get(self, request):
        return self.json(
            {
                "api_key": str(request.user.settings.api_key()),
                "qr_code": qr_from_text(self.get_qr_code_data(request), size="s"),
            }
        )


class SiteSettings(JsonMixin, View):
    def dispatch(self, request, *args, **kwargs):
        if not (request.user.is_active and request.user.is_staff):
            return self.handle_no_permission()
        return super().dispatch(request, *args, **kwargs)

    def get_form(self, *args):
        editor = dbsettings_forms.customized_editor(
            self.request.user, dbsettings_loading.get_all_settings()
        )
        return editor(*args)

    def get(self, request):
        return self.json(
            {"form": serialize_form(request, self.get_form()), "object": None}
        )

    def post(self, request):
        form = self.get_form(request.POST.copy(), request.FILES)
        if not form.is_valid():
            return self.json({"errors": serialize_errors(form)}, status=422)
        site_settings(request)
        messages.success(request, _("Settings saved!"))
        return redirect("babybuddy:site_settings")
