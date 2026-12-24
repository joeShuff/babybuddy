# -*- coding: utf-8 -*-
import json
import re

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import Client, TestCase
from django.urls import clear_script_prefix, set_script_prefix
from django.utils import timezone

from core import models


class UiTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("fake", verbosity=0, children=2, days=3)
        cls.child = models.Child.objects.first()
        cls.dashboard = f"/children/{cls.child.slug}/dashboard/"
        cls.user = cls.create_user("tester", is_superuser=True, is_staff=True)

    @staticmethod
    def create_user(username, group=None, **kwargs):
        user = get_user_model().objects.create_user(username, **kwargs)
        if group:
            user.groups.add(Group.objects.get(name=settings.BABY_BUDDY[group]))
        return user

    def setUp(self):
        # Requests in tests do not reset the prefix like a server does, so an
        # ingress path would remain after a Home Assistant test.
        set_script_prefix("/")
        self.addCleanup(clear_script_prefix)
        self.client.force_login(self.user)

    def get(self, path, status=200, **kwargs):
        response = self.client.get(f"/ui{path}", **kwargs)
        self.assertEqual(response.status_code, status, path)
        return response.json()

    def switch(self, ui, path="/"):
        return self.client.post("/ui/switch/", {"ui": ui, "path": path})


class SwitchTestCase(UiTestCase):
    def test_switch_and_back(self):
        self.assertContains(self.client.get("/dashboard/"), "Try the new UI")
        self.assertEqual(self.switch("new", self.dashboard).url, f"/ui{self.dashboard}")
        self.assertEqual(self.switch("classic", self.dashboard).url, self.dashboard)
        self.assertEqual(self.client.get(self.dashboard).status_code, 200)

    def test_pages_open_in_the_chosen_ui(self):
        self.switch("new")
        self.assertRedirects(
            self.client.get("/", follow=True), "/ui/dashboard/", status_code=302
        )
        self.assertRedirects(
            self.client.get(f"{self.dashboard}?a=1"), f"/ui{self.dashboard}?a=1"
        )
        # Not replaced yet.
        page = self.client.get("/feedings/")
        self.assertContains(page, "Back to the classic UI")
        self.assertNotContains(page, "Try the new UI")

    def test_missing_page_opens_in_the_classic_ui(self):
        for path in ("feedings/?page=1", "timers/add/", "nothing/here/"):
            with self.subTest(path=path):
                response = self.client.get(f"/ui/{path}")
                self.assertEqual(response.url, f"/{path}")

    def test_switch_on_missing_page_opens_the_dashboard(self):
        self.assertEqual(self.switch("new", "/feedings/?page=1").url, "/ui/")
        self.assertEqual(self.switch("new", "/session/").url, "/ui/")

    def test_stays_on_this_site(self):
        for path in ("https://example.com/", "//example.com/", "///example.com"):
            for ui, root in (("new", "/ui/"), ("classic", "/")):
                with self.subTest(path=path, ui=ui):
                    self.assertEqual(self.switch(ui, path).url, root)
        self.assertEqual(self.client.get("/ui///example.com/").url, "/example.com/")

    def test_requires_post_and_csrf_token(self):
        self.assertEqual(self.client.get("/ui/switch/").status_code, 405)
        client = Client(enforce_csrf_checks=True)
        self.assertEqual(client.post("/ui/switch/").status_code, 403)


class AppTestCase(UiTestCase):
    def test_app(self):
        for path in ("/ui/", "/ui/dashboard/", f"/ui{self.dashboard}"):
            self.assertContains(self.client.get(path), '<div id="root"')

    def test_requires_login(self):
        self.client.logout()
        response = self.client.get("/ui/dashboard/")
        self.assertRedirects(response, "/login/?next=/ui/dashboard/")
        for path in ("/session/", "/api/dashboard/", f"/api{self.dashboard}"):
            self.assertEqual(self.get(path, status=401), {"messages": []})

    def test_language(self):
        self.user.settings.language = "ar"
        self.user.settings.save()
        page = self.client.get("/ui/")
        self.assertContains(page, 'lang="ar"')
        self.assertContains(page, 'dir="rtl"')
        self.assertContains(page, "/ui/catalog/ar.js")

    def test_catalog(self):
        script = self.client.get("/ui/catalog/fr.js").content.decode()
        catalog = json.loads(script.split(" = ", 1)[1].rstrip(";"))
        self.assertEqual(catalog["Feedings"], "Alimentations")
        self.assertContains(self.client.get("/ui/catalog/nope.js"), "{}")

    def test_manifest(self):
        manifest = json.loads(self.client.get("/ui/site.webmanifest").content)
        self.assertEqual(manifest["start_url"], "/ui/")

    def test_session(self):
        models.Timer.objects.create(user=self.user, start=timezone.now())
        session = self.get("/session/")
        self.assertEqual(session["user"], {"name": "tester", "is_staff": True})
        self.assertIn("core.add_feeding", session["permissions"])
        self.assertEqual(len(session["children"]), 2)
        self.assertEqual(len(session["timers"]), 1)

    def test_csrf_token_works_in_the_classic_ui(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        token = client.get("/ui/session/").json()["csrf"]
        response = client.post(
            "/timers/add/quick/",
            {"child": self.child.pk, "csrfmiddlewaretoken": token},
        )
        timer = models.Timer.objects.latest("pk")
        self.assertEqual(response.url, f"/timers/{timer.pk}/")
        self.assertEqual(timer.child, self.child)


class DashboardTestCase(UiTestCase):
    def test_dashboard(self):
        data = self.get("/api/dashboard/")
        self.assertEqual(len(data["children"]), 2)
        self.assertEqual([card["kind"] for card in data["cards"]], ["timers"])

    def test_redirects_like_the_classic_ui(self):
        models.Child.objects.exclude(pk=self.child.pk).delete()
        self.assertEqual(self.get("/api/dashboard/")["redirect"], self.dashboard)
        models.Child.objects.all().delete()
        self.assertEqual(self.get("/api/dashboard/")["redirect"], "/welcome/")

    def test_child_dashboard(self):
        data = self.get(f"/api{self.dashboard}")
        self.assertEqual(data["child"]["name"], str(self.child))
        cards = {card["id"]: card for card in data["cards"]}
        self.assertEqual(len(cards), 16)
        change = models.DiaperChange.objects.filter(child=self.child).latest("time")
        self.assertEqual(
            cards["_diaperchange_last"]["edit_path"], f"/changes/{change.pk}/"
        )
        self.assertEqual(len(cards["_sleep_recent"]["days"]), 8)

    def test_hides_empty_cards(self):
        child = models.Child.objects.create(
            first_name="New", last_name="Born", birth_date=timezone.localdate()
        )
        path = f"/api/children/{child.slug}/dashboard/"
        shown = len(self.get(path)["cards"])
        self.user.settings.dashboard_hide_empty = True
        self.user.settings.save()
        self.assertLess(len(self.get(path)["cards"]), shown)

    def test_not_found(self):
        self.get("/api/children/nobody/dashboard/", status=404)
        self.get("/api/feedings/", status=404)

    def test_read_only(self):
        self.client.force_login(self.create_user("reader", "READ_ONLY_GROUP_NAME"))
        permissions = self.get("/session/")["permissions"]
        self.assertTrue(all(name.startswith("core.view_") for name in permissions))
        for card in self.get(f"/api{self.dashboard}")["cards"]:
            self.assertNotIn("edit_path", card)

    def test_caregiver(self):
        self.client.force_login(self.create_user("nanny", "CAREGIVER_GROUP_NAME"))
        types = [card["type"] for card in self.get(f"/api{self.dashboard}")["cards"]]
        self.assertIn("feeding", types)
        self.assertNotIn("pumping", types)


class HomeAssistantTestCase(UiTestCase):
    headers = {
        "X-Ingress-Path": "/magic/sub/url",
        "X-Hass-Source": "core.ingress",
    }

    def test_ingress_path(self):
        page = self.client.get("/ui/", headers=self.headers)
        self.assertTrue(page.wsgi_request.is_homeassistant_ingress_request)
        config = json.loads(
            re.search(
                r'<script id="config"[^>]*>(.*?)</script>', page.content.decode()
            )[1]
        )
        self.assertEqual(config["base"], "/magic/sub/url/ui/")
        self.assertEqual(config["api"], "/magic/sub/url/ui/api/")
        picture = self.get("/session/", headers=self.headers)["children"][0]["picture"]
        self.assertTrue(picture.startswith("/magic/sub/url/"), picture)

        response = self.client.get("/ui/feedings/", headers=self.headers)
        self.assertEqual(response.url, "/magic/sub/url/feedings/")
        self.switch("new")
        response = self.client.get(self.dashboard, headers=self.headers)
        self.assertEqual(response.url, f"/magic/sub/url/ui{self.dashboard}")
