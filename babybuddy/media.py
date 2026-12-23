# -*- coding: utf-8 -*-
import posixpath

from django.conf import settings
from django.http import Http404
from django.utils.cache import patch_vary_headers
from django.views.static import serve
from rest_framework.exceptions import NotAuthenticated, PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

# Upload folders and the permission needed to see the pictures in them. These
# match the `upload_to` values in `core.models`. Anything else is not served.
MEDIA_PERMISSIONS = {
    "child/picture/": "core.view_child",
    "notes/images/": "core.view_note",
}

# ImageKit saves thumbnails here, followed by the path of the original picture.
THUMBNAIL_PREFIX = "CACHE/images/"


class MediaView(APIView):
    """
    Serves uploaded pictures to users who may see the entry they belong to, so
    that they do not depend on a web server in front of Baby Buddy. Accepts a
    session or an API token, like the API does.
    """

    # The permission depends on the path, so it is checked in `get`.
    permission_classes = [AllowAny]
    # Keep this view out of the generated API schema.
    schema = None

    def get(self, request, path):
        if not request.user.is_authenticated:
            raise NotAuthenticated()

        # Resolve any ".." first so the permission is checked for the same file
        # that is served.
        path = posixpath.normpath(path)
        original = path.removeprefix(THUMBNAIL_PREFIX)
        for folder, permission in MEDIA_PERMISSIONS.items():
            if original.startswith(folder):
                if not request.user.has_perm(permission):
                    raise PermissionDenied()
                return serve(request, path, document_root=settings.MEDIA_ROOT)
        raise Http404()

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        # Pictures are private: a proxy or CDN must not keep a copy, and a
        # browser must check that the user still has access before reusing one.
        response["Cache-Control"] = "private, no-cache"
        patch_vary_headers(response, ("Cookie", "Authorization"))
        return response
