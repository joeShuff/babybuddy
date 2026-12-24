# -*- coding: utf-8 -*-
"""
Fills in what is already known, so that an entry takes as few taps as possible.

An add form starts from the last entry like it. With `?quick=1` a form can also be
submitted with nothing but what is different: every field that is left out gets the
value it would have had in the form. It is still the form that validates and saves.
"""

import datetime

from django.forms import FileField
from django.http import QueryDict
from django.utils.translation import gettext as _

from core import forms, models

from .serializers import format_number, format_time, serialize_field, time_ago

BREASTS = ("left breast", "right breast", "both breasts")

# What a timer is for is read from its name, so a timer that was started somewhere
# else, such as in an automation, works too. By name: the path of the pages of the
# entry it becomes, and the feeding method.
TIMER_KINDS = {
    "Sleep": ("sleep", None),
    "Tummy Time": ("tummy-time", None),
    "Pumping": ("pumping", None),
    "Feeding": ("feedings", None),
    "Left breast": ("feedings", "left breast"),
    "Right breast": ("feedings", "right breast"),
    "Both breasts": ("feedings", "both breasts"),
}

# How many entries to look back for habits.
RECENT = 20
RECENT_MEDICATION = 200
MAX_MEDICATIONS = 8

# These belong to one moment, so they are not repeated.
NOT_REPEATED = {
    "child",
    "date",
    "end",
    "image",
    "milestone",
    "notes",
    "start",
    "time",
}


def timer_kind(timer):
    """
    Get the English name of what a timer is for, or `None` when it does not say.
    """
    name = (timer.name or "").strip().casefold()
    for label in TIMER_KINDS:
        if name in (label.casefold(), _(label).casefold()):
            return label
    return None


def _last_feeding(child, methods):
    return (
        models.Feeding.objects.filter(child=child, method__in=methods)
        .order_by("end")
        .last()
    )


def _repeat(form, entry):
    """
    Get the values of an entry for a new one.
    """
    values = {}
    for name in form.fields:
        if name in NOT_REPEATED or name == "timer":
            continue
        if name == "tags":
            values[name] = list(entry.tags.all())
        elif name == "next_dose_interval":
            interval = entry.next_dose_interval
            values[name] = (
                f"{interval / datetime.timedelta(hours=1):g}" if interval else 0
            )
        else:
            values[name] = getattr(entry, name)
    return values


def _get_like(form, request):
    """
    Get the entry to repeat, from `?like=<id>`.
    """
    model = form._meta.model
    pk = request.GET.get("like", "")
    if not (
        pk.isdecimal()
        and request.user.has_perm(
            f"{model._meta.app_label}.view_{model._meta.model_name}"
        )
    ):
        return None
    return model.objects.filter(pk=pk).first()


def get_initial(form, request):
    """
    Get the values an add form starts with, besides those from the form itself.
    """
    like = _get_like(form, request)
    if like:
        return {"child": form.initial.get("child") or like.child, **_repeat(form, like)}

    child = form.initial.get("child")
    if not child or not request.user.has_perm("core.view_feeding"):
        return {}
    if isinstance(form, forms.BottleFeedingForm):
        last = _last_feeding(child, ["bottle"])
        return {"type": last.type, "amount": last.amount} if last else {}
    if isinstance(form, forms.FeedingForm):
        method = request.GET.get("method")
        if method in BREASTS:
            last = _last_feeding(child, BREASTS)
            return {"method": method, "type": last.type if last else "breast milk"}
    return {}


def fill_in(request, form, data):
    """
    Get the data to submit: what was sent, and the initial value of other fields.
    :param form: the form, without any data.
    """
    filled = QueryDict(mutable=True)
    for name, field in form.fields.items():
        if name in data or field.disabled or isinstance(field, FileField):
            continue
        value = serialize_field(request, form[name])["value"]
        if name == "tags":
            value = ",".join(f'"{tag["name"]}"' for tag in value or [])
        if value is True:
            value = "on"
        if value not in (None, "", False):
            filled[name] = value
    filled.update(data)
    return filled


def _serialize_medication(entry):
    dosage = f"{entry.dosage:g}" if entry.dosage is not None else ""
    ready = entry.next_dose_ready
    return {
        "id": entry.pk,
        "name": entry.name,
        "dosage": f"{dosage} {entry.get_dosage_unit_display() or ''}".strip(),
        "since": time_ago(entry.time),
        # Only while it is too soon for the next dose.
        "next": format_time(entry.next_dose_time) if ready is False else None,
    }


def _get_medications(child):
    """
    Get the last time each medication was given, the most recent first.
    """
    latest = {}
    for entry in models.Medication.objects.filter(child=child).order_by("-time")[
        :RECENT_MEDICATION
    ]:
        latest.setdefault(entry.name.strip().casefold(), entry)
    return [_serialize_medication(entry) for entry in latest.values()][:MAX_MEDICATIONS]


def _get_feeding_habits(child):
    recent = list(models.Feeding.objects.filter(child=child).order_by("-end")[:RECENT])
    bottle = next((entry for entry in recent if entry.method == "bottle"), None)
    return {
        # Without any feedings there is no telling yet.
        "breast": not recent or any(entry.method in BREASTS for entry in recent),
        "bottle": bottle
        and {
            "id": bottle.pk,
            "type": bottle.get_type_display(),
            "amount": format_number(bottle.amount),
        },
    }


def get_habits(user, child):
    """
    Get what is needed to offer the usual entries of a child.
    """

    def can_view(model):
        return user.has_perm(f"core.view_{model._meta.model_name}")

    return {
        "used": [
            model._meta.model_name
            for model in (models.Pumping, models.TummyTime, models.Medication)
            if can_view(model) and model.objects.filter(child=child).exists()
        ],
        "feeding": (
            _get_feeding_habits(child)
            if can_view(models.Feeding)
            else {"breast": True, "bottle": None}
        ),
        "medications": (_get_medications(child) if can_view(models.Medication) else []),
    }
