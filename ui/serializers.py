# -*- coding: utf-8 -*-
"""
Converts models to plain data for the React front end.

Dates, durations and numbers are formatted here, using the same helpers as the Django
templates, so that both front ends agree on language and locale.
"""

from django.templatetags.static import static
from django.urls import get_script_prefix, reverse
from django.utils import formats, timesince, timezone
from django.utils.translation import gettext as _

from imagekit.cachefiles import ImageCacheFile
from imagekit.registry import generator_registry

from core.templatetags.duration import child_age_string


def client_path(url):
    """
    Get the front end route for a URL on this site. Front end routes match the
    paths of the Django pages, without any script or API prefix.
    """
    api_root = reverse("ui:api-root")
    for prefix in (api_root, get_script_prefix()):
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
    return "" if value is None else str(formats.localize(value))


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
