# -*- coding: utf-8 -*-
import io
import os
import tempfile
from unittest import mock

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.files.uploadedfile import SimpleUploadedFile
from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase, TestCase, override_settings
from django.urls import set_script_prefix
from django.utils import timezone
from PIL import Image
from rest_framework.authtoken.models import Token

from babybuddy.middleware import HomeAssistant
from core import models


def picture(name):
    content = io.BytesIO()
    Image.new("RGB", (300, 300), "red").save(content, "PNG")
    return SimpleUploadedFile(name, content.getvalue(), content_type="image/png")


class MediaTestCase(TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.media_root = os.path.join(folder.name, "media")
        os.mkdir(self.media_root)
        override = override_settings(MEDIA_ROOT=self.media_root)
        override.enable()
        self.addCleanup(override.disable)

        self.child = models.Child.objects.create(
            first_name="Media",
            last_name="Child",
            birth_date=timezone.localdate(),
            picture=picture("child.png"),
        )
        self.note = models.Note.objects.create(
            child=self.child, note="Picture", image=picture("note.png")
        )
        self.urls = (self.child.picture.url, self.note.image.url)
        self.user = get_user_model().objects.create_user("media", password="media")

    def join_group(self, name):
        self.user.groups.add(Group.objects.get(name=settings.BABY_BUDDY[name]))

    def test_signed_out(self):
        for url in self.urls:
            response = self.client.get(url)
            self.assertIn(response.status_code, (401, 403))
            self.assertEqual(response["Cache-Control"], "private, no-cache")

    def test_signed_in(self):
        self.join_group("READ_ONLY_GROUP_NAME")
        self.client.force_login(self.user)
        for url in self.urls:
            response = self.client.get(url)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response["Content-Type"], "image/png")
            self.assertEqual(response["Cache-Control"], "private, no-cache")
            self.assertTrue(b"".join(response.streaming_content).startswith(b"\x89PNG"))

            response = self.client.get(
                url, headers={"If-Modified-Since": response["Last-Modified"]}
            )
            self.assertEqual(response.status_code, 304)
            self.assertEqual(response["Cache-Control"], "private, no-cache")

    def test_api_token(self):
        self.join_group("READ_ONLY_GROUP_NAME")
        token = Token.objects.get_or_create(user=self.user)[0]
        headers = {"Authorization": f"Token {token.key}"}
        for url in self.urls:
            self.assertEqual(self.client.get(url, headers=headers).status_code, 200)
        headers = {"Authorization": "Token wrong"}
        for url in self.urls:
            self.assertIn(self.client.get(url, headers=headers).status_code, (401, 403))

    def test_expired_access(self):
        self.join_group("READ_ONLY_GROUP_NAME")
        self.user.settings.access_expires = timezone.now()
        self.user.settings.save()
        self.client.force_login(self.user)
        for url in self.urls:
            self.assertIn(self.client.get(url).status_code, (401, 403))

    def test_no_permission(self):
        self.client.force_login(self.user)
        for url in self.urls:
            self.assertEqual(self.client.get(url).status_code, 403)

    def test_thumbnails_on_pages(self):
        user = get_user_model().objects.create_superuser("admin-media", password="x")
        self.client.force_login(user)
        for page in ("/notes/", f"/children/{self.child.slug}/"):
            content = self.client.get(page).content.decode()
            start = content.index("/media/CACHE/images/")
            thumbnail = content[start : content.index('"', start)]
            self.assertEqual(self.client.get(thumbnail).status_code, 200)

            self.client.logout()
            self.assertIn(self.client.get(thumbnail).status_code, (401, 403))
            self.client.force_login(user)

    def test_other_files(self):
        user = get_user_model().objects.create_superuser("admin-media", password="x")
        self.client.force_login(user)
        for name in ("media/private.txt", "outside.txt"):
            with open(os.path.join(os.path.dirname(self.media_root), name), "w") as f:
                f.write("private")
        for path in (
            "private.txt",
            "child/picture/",
            "child/picture/missing.png",
            "child/picture/../../private.txt",
            "child/picture/../../../outside.txt",
            "child/picture/%2e%2e/%2e%2e/%2e%2e/outside.txt",
        ):
            self.assertEqual(self.client.get(f"/media/{path}").status_code, 404, path)

    def test_permission_is_for_the_served_file(self):
        """A path through the child folder must not open a note's picture."""
        self.user.user_permissions.add(
            Permission.objects.get(
                codename="view_child", content_type__app_label="core"
            )
        )
        self.client.force_login(self.user)
        self.assertEqual(self.client.get(self.urls[0]).status_code, 200)
        sneaky = f"/media/child/picture/../../{self.note.image.name}"
        self.assertEqual(self.client.get(sneaky).status_code, 403)


class MediaUrlHomeAssistantTestCase(SimpleTestCase):
    def test_first_request_through_ingress(self):
        """The ingress path must not stay in MEDIA_URL for later requests."""
        self.addCleanup(set_script_prefix, "/")
        set_script_prefix("/")
        # Start from a process that has not used MEDIA_URL yet.
        with mock.patch.dict(settings.__dict__):
            settings.__dict__.pop("MEDIA_URL", None)
            middleware = HomeAssistant(
                lambda request: HttpResponse(f'<img src="{settings.MEDIA_URL}a.png">')
            )
            ingress = RequestFactory().get(
                "/",
                headers={"X-Hass-Source": "core.ingress", "X-Ingress-Path": "/magic"},
            )
            self.assertContains(middleware(ingress), 'src="/magic/media/a.png"')
            direct = RequestFactory().get("/")
            self.assertContains(middleware(direct), 'src="/media/a.png"')
