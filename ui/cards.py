# -*- coding: utf-8 -*-
"""
Dashboard cards for the React front end.

The figures come from the functions behind the template cards, so both
dashboards always show the same numbers.
"""

from django.utils import timezone
from django.utils.text import Truncator
from django.utils.translation import gettext as _, ngettext

from core.templatetags.datetime import datetime_short
from core.templatetags.duration import dayssince, deltasince, duration_string
from dashboard.templatetags import cards

from .quick import timer_kind
from .serializers import format_number, format_time, short_duration


def _ago(value):
    return _("%(time_ago)s ago") % {
        "time_ago": duration_string(deltasince(value), "m") or _no_minutes()
    }


def _no_minutes():
    return ngettext("%(minutes)s minute", "%(minutes)s minutes", 0) % {"minutes": 0}


def _days_ago(days):
    return dayssince(timezone.localdate() - timezone.timedelta(days=days))


def _last(data, key, title, path, when, times, lines):
    instance = data[key]
    card = {"kind": "last", "title": title, "path": path}
    if instance:
        card.update(
            {
                "headline": _ago(when(instance)),
                "at": when(instance).isoformat(),
                "subtitle": times(instance),
                "lines": [line for line in lines(instance) if line],
            }
        )
        if data["can_edit"]:
            card["edit_path"] = f"{path}{instance.pk}/"
    return card


def _feeding_last(context, child):
    data = cards.card_feeding_last(context, child)

    def times(feeding):
        times = format_time(feeding.start)
        if feeding.end != feeding.start:
            times += " – " + format_time(feeding.end)
        return times

    def lines(feeding):
        amount = f" ({format_number(feeding.amount)})" if feeding.amount else ""
        yield f"{feeding.get_type_display()}, {feeding.get_method_display()}{amount}"

    return data, _last(
        data,
        "feeding",
        _("Last Feeding"),
        "/feedings/",
        lambda feeding: data["feeding_diff_base"],
        times,
        lines,
    )


def _diaperchange_last(context, child):
    data = cards.card_diaperchange_last(context, child)
    return data, _last(
        data,
        "change",
        _("Last Diaper Change"),
        "/changes/",
        lambda change: change.time,
        lambda change: format_time(change.time),
        lambda change: [", ".join(str(a) for a in change.attributes())],
    )


def _pumping_last(context, child):
    data = cards.card_pumping_last(context, child)
    return data, _last(
        data,
        "pumping",
        _("Last Pumping"),
        "/pumping/",
        lambda pumping: pumping.start,
        lambda pumping: format_time(pumping.start),
        lambda pumping: ["{}: {}".format(_("Amount"), format_number(pumping.amount))],
    )


def _sleep_last(context, child):
    data = cards.card_sleep_last(context, child)
    return data, _last(
        data,
        "sleep",
        _("Last Sleep"),
        "/sleep/",
        lambda sleep: sleep.end,
        lambda sleep: format_time(sleep.end),
        lambda sleep: [short_duration(sleep.duration)],
    )


def _medication_last(context, child):
    data = cards.card_medication_last(context, child)

    def lines(medication):
        dosage = (
            f"{format_number(medication.dosage)} {medication.get_dosage_unit_display()}"
        )
        yield ", ".join(part for part in (medication.name, dosage.strip()) if part)
        if medication.next_dose_time and not medication.next_dose_ready:
            yield _("Next dose at %(next_time)s") % {
                "next_time": format_time(medication.next_dose_time)
            }
        yield Truncator(medication.notes or "").chars(50)

    card = _last(
        data,
        "medication",
        _("Last Medication"),
        "/medication/",
        lambda medication: medication.time,
        lambda medication: format_time(medication.time),
        lines,
    )
    if data["medication"] and data["medication"].next_dose_ready:
        card["badge"] = _("Next dose ready")
    return data, card


def _days(data, key, title, path, amount, count):
    return {
        "kind": "days",
        "title": title,
        "path": path,
        "days": [
            {
                "label": dayssince(day["date"].date()),
                "value": (
                    day["total"].total_seconds()
                    if isinstance(day["total"], timezone.timedelta)
                    else day["total"]
                ),
                "text": amount(day["total"]) if day["total"] else _("None"),
                "count": count(day["count"]) if day["count"] else "",
            }
            for day in data[key]
        ],
    }


def _amount(total):
    return format_number(round(total, 1))


def _feeding_recent(context, child):
    data = cards.card_feeding_recent(context, child)
    return data, _days(
        data,
        "feedings",
        _("Recent Feedings"),
        "/feedings/",
        _amount,
        lambda n: ngettext("%(counter)s feeding", "%(counter)s feedings", n)
        % {"counter": n},
    )


def _pumping_recent(context, child):
    data = cards.card_pumping_recent(context, child)
    return data, _days(
        data,
        "pumpings",
        _("Recent Pumpings"),
        "/pumping/",
        _amount,
        lambda n: ngettext("%(counter)s pumping", "%(counter)s pumpings", n)
        % {"counter": n},
    )


def _sleep_recent(context, child):
    data = cards.card_sleep_recent(context, child)
    return data, _days(
        data,
        "sleeps",
        _("Recent Sleep"),
        "/sleep/",
        lambda total: duration_string(total, "m"),
        lambda n: ngettext("%(counter)s sleep", "%(counter)s sleeps", n)
        % {"counter": n},
    )


def _split(data, title, path, days):
    return {
        "kind": "split",
        "title": title,
        "path": path,
        "subtitle": _("Past Week") if data["total"] else _("None"),
        "days": days,
    }


def _diaperchange_types(context, child):
    data = cards.card_diaperchange_types(context, child)
    days = [
        {
            "label": _days_ago(key),
            "summary": f"{day['changes']:.0f} " + _("changes"),
            "parts": [
                {"value": day["wet"], "text": f"{day['wet']:.0f} " + _("wet")},
                {"value": day["solid"], "text": f"{day['solid']:.0f} " + _("solid")},
                {"value": day["empty"], "text": f"{day['empty']:.0f}"},
            ],
        }
        for key, day in data["stats"].items()
        if day["changes"]
    ]
    return data, _split(data, _("Diaper Changes"), "/changes/", days)


def _breastfeeding(context, child):
    data = cards.card_breastfeeding(context, child)

    def part(day, side, label):
        text = f"{day[side + '_count']} {label}"
        if day[side + "_duration"]:
            text += f" ({duration_string(day[side + '_duration'], 'm')})"
        return {"value": day[side + "_count"], "text": text}

    days = [
        {
            "label": _days_ago(key),
            "summary": "{} {} {}".format(
                day["count"], _("feedings in"), duration_string(day["duration"], "m")
            ),
            "parts": [part(day, "left", _("left")), part(day, "right", _("right"))],
        }
        for key, day in data["stats"].items()
        if day
    ]
    return data, _split(data, _("Breastfeeding"), "/feedings/", days)


def _feeding_last_method(context, child):
    data = cards.card_feeding_last_method(context, child)
    methods = []
    for index, feeding in enumerate(reversed(data["feedings"])):
        label = (
            ngettext("%(n)s feeding ago", "%(n)s feedings ago", index) % {"n": index}
            if index
            else _("most recent")
        )
        methods.append({"text": feeding.get_method_display(), "label": label})
    return data, {
        "kind": "methods",
        "title": _("Last Feeding Method"),
        "path": "/feedings/",
        "methods": methods,
    }


def _statistics(context, child):
    data = cards.card_statistics(context, child)
    stats = []
    for stat in data["stats"]:
        text = None
        if stat["stat"]:
            text = (
                duration_string(stat["stat"], "m")
                if stat["type"] == "duration"
                else format_number(round(stat["stat"], 1))
            )
        stats.append({"title": stat["title"], "text": text})
    return data, {
        "type": "statistics",
        "kind": "stats",
        "title": _("Statistics"),
        "stats": stats,
    }


def _sleep_naps_day(context, child):
    data = cards.card_sleep_naps_day(context, child)
    count = data["count"]
    return data, {
        "kind": "list",
        "title": _("Today's Naps"),
        "path": "/sleep/",
        "headline": (
            ngettext("%(count)s nap", "%(count)s naps", count) % {"count": count}
            if count
            else None
        ),
        "lines": [short_duration(data["total"])] if data["total"] else [],
    }


def _tummytime_day(context, child):
    data = cards.card_tummytime_day(context, child)
    return data, {
        "kind": "list",
        "title": _("Today's Tummy Time"),
        "path": "/tummy-time/",
        "headline": short_duration(data["stats"]["total"]) or None,
        "lines": [
            _("%(duration)s at %(end)s")
            % {
                "duration": duration_string(instance.duration),
                "end": format_time(instance.end),
            }
            for instance in data["instances"]
        ],
    }


def _notes_recent(context, child):
    data = cards.card_notes_recent(context, child)
    return data, {
        "kind": "notes",
        "title": _("Recent Notes"),
        "path": "/notes/",
        "notes": [
            {
                "time": datetime_short(note.time),
                "text": Truncator(note.note).chars(120),
                "path": f"/notes/{note.pk}/",
            }
            for note in data["notes"]
        ],
    }


def timer_list(context, child=None):
    data = cards.card_timer_list(context, child)
    return data, {
        "kind": "timers",
        "title": _("Timers"),
        "path": "/timers/",
        "timers": [serialize_timer(timer) for timer in data["instances"]],
    }


def serialize_timer(timer):
    return {
        "id": timer.pk,
        "title": str(timer.title_with_child),
        "name": str(timer),
        # To start it again when stopping it is undone.
        "label": timer.name or "",
        "start": timer.start.isoformat(),
        "kind": timer_kind(timer),
        "child": (
            {
                "id": timer.child_id,
                "name": str(timer.child),
                "slug": timer.child.slug,
            }
            if timer.child
            else None
        ),
        "user": timer.user_username,
        "started": _("Started by %(user)s at %(start)s")
        % {"user": timer.user_username, "start": format_time(timer.start)},
        "elapsed": int(timer.duration().total_seconds()),
    }


# The order of the cards, with the permission needed to see each.
CHILD_CARDS = (
    ("timer", timer_list),
    ("feeding", _feeding_last),
    ("diaperchange", _diaperchange_last),
    ("sleep", _sleep_last),
    ("pumping", _pumping_last),
    ("medication", _medication_last),
    ("feeding", _feeding_last_method),
    ("feeding", _feeding_recent),
    ("sleep", _sleep_recent),
    ("sleep", _sleep_naps_day),
    ("tummytime", _tummytime_day),
    ("pumping", _pumping_recent),
    ("diaperchange", _diaperchange_types),
    ("feeding", _breastfeeding),
    ("note", _notes_recent),
    (None, _statistics),
)


def get_cards(request, child=None):
    """
    Get the dashboard cards the user may see.
    :param child: a Child instance or `None` for the overall dashboard.
    """
    context = {"request": request}
    result = []
    for model_name, function in CHILD_CARDS if child else CHILD_CARDS[:1]:
        if model_name and not request.user.has_perm(f"core.view_{model_name}"):
            continue
        data, card = function(context, child)
        if data["empty"] and data["hide_empty"]:
            continue
        result.append({"type": model_name, "id": function.__name__, **card})
    return result
