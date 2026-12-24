# -*- coding: utf-8 -*-
"""
Converts models and forms to plain data for the React front end.

Dates, durations and numbers are formatted here, using the same helpers as the Django
templates, so that both front ends agree on language and locale.
"""

import json

from django import forms
from django.contrib.auth import get_user_model
from django.db import models as db_models
from django.forms.models import ModelChoiceIteratorValue
from django.templatetags.static import static
from django.urls import get_script_prefix, reverse
from django.utils import formats, timesince, timezone
from django.utils.html import conditional_escape
from django.utils.translation import gettext as _

from imagekit.cachefiles import ImageCacheFile
from imagekit.registry import generator_registry

from babybuddy.templatetags.babybuddy import (
    user_is_caregiver,
    user_is_locked,
    user_is_read_only,
)
from core import models
from core.templatetags.datetime import datetime_short
from core.templatetags.duration import child_age_string, duration_string
from core.widgets import ChildRadioSelect, PillRadioSelect, TagsEditor


def client_path(url):
    """
    Get the front end route for a URL on this site. Front end routes match the
    paths of the Django pages, without any script or API prefix.
    """
    api_root = reverse("ui:api-root")
    for prefix in (api_root, reverse("ui:app"), get_script_prefix()):
        if url.startswith(prefix):
            return "/" + url[len(prefix) :]
    return url


def file_url(request, url):
    """
    Add the Home Assistant ingress path to a file URL. The middleware only
    rewrites HTML responses.
    """
    ingress_path = request.headers.get("X-Ingress-Path")
    if (
        getattr(request, "is_homeassistant_ingress_request", False)
        and ingress_path
        and url.startswith("/")
        and not url.startswith(ingress_path)
    ):
        return ingress_path + url
    return url


def thumbnail(request, image, size):
    if not image:
        return None
    generator = generator_registry.get(
        "imagekit:thumbnail", source=image, width=size, height=size
    )
    return file_url(request, ImageCacheFile(generator).url)


def format_date(value):
    if isinstance(value, timezone.datetime):
        return formats.date_format(timezone.localtime(value), "DATETIME_FORMAT")
    return formats.date_format(value, "DATE_FORMAT")


def format_time(value):
    return formats.date_format(timezone.localtime(value), "TIME_FORMAT")


def time_ago(value, now=None):
    return _("%(time_ago)s ago") % {"time_ago": timesince.timesince(value, now)}


def format_number(value):
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    return str(formats.localize(value))


def short_duration(value):
    """
    Leave out the seconds, unless there is nothing else.
    """
    return duration_string(value, "m") or duration_string(value)


def serialize_child(request, child, size=80):
    return {
        "id": child.pk,
        "slug": child.slug,
        "name": str(child),
        "picture": thumbnail(request, child.picture, size)
        or file_url(request, static("babybuddy/img/core/child-placeholder.png")),
        "born": format_date(child.birth_datetime()),
        "age": child_age_string(child.birth_datetime()),
    }


def serialize_tags(tags):
    return [{"name": tag.name, "color": tag.color} for tag in tags]


def _serialize_field_value(request, instance, field):
    value = getattr(instance, field.name)
    if isinstance(field, db_models.ForeignKey):
        if isinstance(value, models.Child):
            return {"name": str(value), "slug": value.slug}
        return str(value) if value else ""
    if isinstance(field, db_models.ImageField):
        return (
            {
                "url": file_url(request, value.url),
                "thumbnail": thumbnail(request, value, 160),
            }
            if value
            else None
        )
    if field.choices:
        return str(getattr(instance, f"get_{field.name}_display")())
    if value is None or isinstance(value, bool):
        return value
    if isinstance(field, db_models.DateTimeField):
        return datetime_short(value)
    if isinstance(field, db_models.DateField):
        return format_date(value)
    if isinstance(field, db_models.DurationField):
        return short_duration(value)
    if isinstance(field, (db_models.FloatField, db_models.IntegerField)):
        return format_number(value)
    return str(value)


def serialize_row(request, instance):
    """
    Serialize a model instance for a list page.
    """
    if isinstance(instance, get_user_model()):
        return {
            "id": instance.pk,
            "name": instance.username,
            "username": instance.username,
            "first_name": instance.first_name,
            "last_name": instance.last_name,
            "email": instance.email,
            "is_read_only": user_is_read_only(instance),
            "is_caregiver": user_is_caregiver(instance),
            "is_staff": instance.is_staff,
            "is_active": instance.is_active,
            "is_locked": user_is_locked(instance),
        }

    row = {
        field.name: _serialize_field_value(request, instance, field)
        for field in instance._meta.concrete_fields
        if field.name != "id"
    }
    row.update({"id": instance.pk, "name": str(instance)})
    if isinstance(instance, models.Child):
        row.update(serialize_child(request, instance))
    if isinstance(instance, models.Tag):
        row["items"] = instance.core_tagged_items__count
        row["last_used"] = format_date(instance.last_used)
    if isinstance(instance, models.Timer):
        row["user"] = instance.user_username
    if isinstance(instance, models.Medication):
        row["medication"] = instance.name
        row["dosage"] = f"{row['dosage'] or ''} {row['dosage_unit']}".strip()
    if hasattr(instance, "tags"):
        row["tags"] = serialize_tags(instance.tags.all())
    if hasattr(instance, "previous_time"):
        start = getattr(instance, "start", None) or instance.time
        row["previous"] = (
            time_ago(instance.previous_time, start) if instance.previous_time else ""
        )
    return row


def _field_type(field):
    widget = field.widget
    for widget_class, name in (
        (TagsEditor, "tags"),
        (ChildRadioSelect, "child"),
        (PillRadioSelect, "pills"),
        (forms.CheckboxInput, "checkbox"),
        (forms.Select, "select"),
        (forms.Textarea, "textarea"),
        (forms.FileInput, "file"),
    ):
        if isinstance(widget, widget_class):
            return name
    # `TagAdminForm` sets a different input type using an attribute.
    return widget.attrs.get("type", widget.input_type)


def _field_value(request, bound_field, field_type):
    value = bound_field.value()
    if field_type == "tags":
        return serialize_tags(value) if value and not isinstance(value, str) else []
    if field_type == "file":
        if not value or not hasattr(value, "url"):
            return None
        return {"url": file_url(request, value.url), "name": str(value)}
    if field_type == "checkbox":
        return bool(value)
    if field_type == "password" or value is None:
        return ""
    if field_type == "select":
        # Durations and booleans are matched to the choices by the widget.
        return next(iter(bound_field.field.widget.format_value(value)), "")
    if field_type == "hidden":
        return bound_field.field.widget.format_value(value) or ""
    if isinstance(value, models.Child):
        return str(value.pk)
    if hasattr(value, "isoformat"):
        return value.isoformat()
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    return str(value)


def _serialize_choices(request, field, field_type):
    choices = []
    for value, label in field.choices:
        choice = {"value": "" if value is None else str(value), "label": str(label)}
        if field_type == "child" and isinstance(value, ModelChoiceIteratorValue):
            choice["picture"] = serialize_child(request, value.instance)["picture"]
        choices.append(choice)
    return choices


def serialize_field(request, bound_field):
    field = bound_field.field
    field_type = _field_type(field)
    attrs = {**field.widget.attrs, **field.widget_attrs(field.widget)}
    data = {
        "name": bound_field.html_name,
        "type": field_type,
        "label": str(bound_field.label),
        "help_text": conditional_escape(field.help_text or ""),
        "required": field.required,
        "disabled": field.disabled,
        "value": _field_value(request, bound_field, field_type),
        "attrs": {
            key: str(attrs[key])
            for key in ("step", "min", "max", "maxlength", "rows", "autocomplete")
            if key in attrs
        },
    }
    if field_type == "datetime-local":
        data["attrs"].setdefault("step", "1")
    if field_type == "child":
        data["choices"] = _serialize_choices(request, field, field_type)
    elif field_type in ("pills", "select"):
        # The widget's choices differ from the field's for nullable booleans.
        data["choices"] = _serialize_choices(request, field.widget, field_type)
    elif field_type == "tags":
        data["suggestions"] = serialize_tags(
            models.Tag.objects.order_by("-last_used")[:256]
        )
    return data


def serialize_form(request, form):
    """
    Serialize a form, including the layout of its fields and any errors.
    """
    fieldsets = getattr(form, "fieldsets", None) or [{"fields": list(form.fields)}]

    def label(fieldset):
        text = fieldset.get("layout_attrs", {}).get("label")
        return _(text) if text else ""

    return {
        "fieldsets": [
            {
                "layout": fieldset.get("layout", "default"),
                "label": label(fieldset),
                "fields": [
                    serialize_field(request, form[name]) for name in fieldset["fields"]
                ],
            }
            for fieldset in fieldsets
        ],
        "errors": serialize_errors(form),
    }


def serialize_errors(form):
    """
    Get form errors as safe HTML. Some errors link to a conflicting entry.
    """
    return {
        name: [conditional_escape(message) for message in errors]
        for name, errors in form.errors.items()
    }


def serialize_figure(script):
    """
    Get the data and layout of a graph from the script created by Plotly, which
    has the form `Plotly.newPlot("id", [data], {layout}, {config})`.
    """
    decoder = json.JSONDecoder()
    position = script.index("Plotly.newPlot(") + len("Plotly.newPlot(")
    arguments = []
    while len(arguments) < 3:
        while script[position] in " \n\r\t,":
            position += 1
        argument, position = decoder.raw_decode(script, position)
        arguments.append(argument)
    return {"data": arguments[1], "layout": arguments[2]}
