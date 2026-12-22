# -*- coding: utf-8 -*-
import datetime
import json
import re

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import Client, TestCase, override_settings
from django.urls import clear_script_prefix, set_script_prefix
from django.utils import timezone

from core import models
from reports import urls as reports_urls
from ui.urls import api_patterns


class UiTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("fake", verbosity=0, children=1, days=3)
        cls.child = models.Child.objects.first()
        cls.user = cls.create_user("tester", is_superuser=True, is_staff=True)

    @staticmethod
    def create_user(username, group=None, **kwargs):
        user = get_user_model().objects.create_user(
            username, password="Very-secret-1", **kwargs
        )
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
        response = self.client.get(f"/ui/api{path}", **kwargs)
        self.assertEqual(response.status_code, status, path)
        return response.json()

    def post(self, path, data=None, status=200, **kwargs):
        response = self.client.post(f"/ui/api{path}", data or {}, **kwargs)
        self.assertEqual(response.status_code, status, path)
        return response.json()

    @staticmethod
    def now(**ago):
        time = timezone.localtime() - datetime.timedelta(**ago)
        return time.strftime("%Y-%m-%dT%H:%M:%S")


class SwitchTestCase(UiTestCase):
    def test_switch_and_back(self):
        self.assertContains(
            self.client.get("/feedings/?method=bottle"), "Try the new UI"
        )

        response = self.client.post(
            "/ui/switch/", {"ui": "new", "path": "/feedings/?method=bottle"}
        )
        self.assertRedirects(response, "/ui/feedings/?method=bottle")
        self.assertRedirects(self.client.get("/"), "/ui/")

        response = self.client.post(
            "/ui/switch/", {"ui": "classic", "path": "/feedings/?method=bottle"}
        )
        self.assertRedirects(response, "/feedings/?method=bottle")
        self.assertRedirects(
            self.client.get("/"), "/dashboard/", target_status_code=302
        )

    def test_new_ui_when_signed_out(self):
        self.client.logout()
        self.client.post("/ui/switch/", {"ui": "new"})
        self.assertRedirects(self.client.get("/"), "/ui/")

    def test_stays_on_this_site(self):
        for path in ("https://example.com/", "//example.com/", "///example.com"):
            for ui, root in (("new", "/ui/"), ("classic", "/")):
                with self.subTest(path=path, ui=ui):
                    response = self.client.post("/ui/switch/", {"ui": ui, "path": path})
                    self.assertEqual(response.url, root)

    def test_requires_post_and_csrf_token(self):
        self.assertEqual(self.client.get("/ui/switch/").status_code, 405)
        client = Client(enforce_csrf_checks=True)
        self.assertEqual(client.post("/ui/switch/").status_code, 403)


class AppTestCase(UiTestCase):
    def test_every_page_loads_the_app(self):
        for path in ("/ui/", "/ui/feedings/", "/ui/children/some-child/reports"):
            self.assertContains(self.client.get(path), '<div id="root"')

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
        session = self.get("/session/")
        self.assertEqual(session["user"], {"name": "tester", "is_staff": True})
        self.assertIn("core.add_feeding", session["permissions"])
        self.assertEqual(session["children"][0]["slug"], self.child.slug)

        self.client.logout()
        session = self.get("/session/")
        self.assertIsNone(session["user"])
        self.assertNotIn("children", session)
        self.assertTrue(session["csrf"])


class PageTestCase(UiTestCase):
    @staticmethod
    def get_pages():
        return [str(pattern.pattern) for pattern in api_patterns]

    def fill(self, pattern):
        """
        Get a path that exists for the pattern of a page.
        """
        for prefix, model in {
            "bmi": models.BMI,
            "changes": models.DiaperChange,
            "feedings": models.Feeding,
            "head-circumference": models.HeadCircumference,
            "height": models.Height,
            "medication": models.Medication,
            "notes": models.Note,
            "pumping": models.Pumping,
            "sleep": models.Sleep,
            "temperature": models.Temperature,
            "timers": models.Timer,
            "tummy-time": models.TummyTime,
            "users": get_user_model(),
            "weight": models.Weight,
        }.items():
            if pattern.startswith(prefix):
                pattern = pattern.replace("<int:pk>", str(model.objects.first().pk))
                pattern = pattern.replace("<pk>", str(model.objects.first().pk))
        slug = (
            models.Tag.objects.first().slug
            if pattern.startswith("tags")
            else self.child.slug
        )
        return "/" + re.sub(r"<(\w+:)?slug>", slug, pattern)

    def test_every_page(self):
        models.Timer.objects.create(user=self.user, start=timezone.now())
        for pattern in self.get_pages():
            path = self.fill(pattern)
            if path in ("/login/", "/logout/", "/timers/add/quick/") or re.search(
                "uidb64|restart", path
            ):
                continue
            with self.subTest(path=path):
                self.assertNotIn("<", path)
                self.get(path)

    def test_every_page_is_private(self):
        models.Timer.objects.create(user=self.user, start=timezone.now())
        self.client.logout()
        public = ("/session/", "/login/", "/logout/", "/reset/")
        for pattern in self.get_pages():
            path = self.fill(pattern)
            if path in public or "uidb64" in path:
                continue
            with self.subTest(path=path):
                self.assertEqual(self.get(path, status=401), {"messages": []})
                self.assertEqual(self.post(path, status=401), {"messages": []})

    def test_not_found(self):
        self.get("/nothing/", status=404)
        self.get("/feedings/999999/", status=404)

    def test_list(self):
        data = self.get("/feedings/?page=1")
        feeding = models.Feeding.objects.order_by("-start").first()
        row = data["rows"][0]
        self.assertEqual(row["id"], feeding.pk)
        self.assertEqual(row["child"]["name"], str(feeding.child))
        self.assertEqual(row["method"], feeding.get_method_display())
        self.assertIn("method", [field["name"] for field in data["filters"]])

        method = feeding.method
        data = self.get(f"/feedings/?method={method}")
        self.assertEqual(
            {row["method"] for row in data["rows"]}, {feeding.get_method_display()}
        )

    def test_child_pages(self):
        base = f"/children/{self.child.slug}/"
        self.assertEqual(self.get(base)["child"]["name"], str(self.child))
        self.assertIsNone(self.get(base)["next"])
        self.assertIsNotNone(self.get(f"{base}?date=2020-01-01")["next"])

        cards = {card["id"] for card in self.get(f"{base}dashboard/")["cards"]}
        self.assertEqual(len(cards), 16)

    def test_dashboard_hides_empty_cards(self):
        child = models.Child.objects.create(
            first_name="New", last_name="Born", birth_date=timezone.localdate()
        )
        path = f"/children/{child.slug}/dashboard/"
        shown = len(self.get(path)["cards"])
        self.user.settings.dashboard_hide_empty = True
        self.user.settings.save()
        self.assertLess(len(self.get(path)["cards"]), shown)

    def test_reports(self):
        reports = [
            str(pattern.pattern).replace("<str:slug>", self.child.slug)
            for pattern in reports_urls.urlpatterns
            if not str(pattern.pattern).endswith("reports")
        ]
        self.assertGreater(len(reports), 20)
        for report in reports:
            with self.subTest(report=report):
                figure = self.get(f"/{report}")["figure"]
                self.assertTrue(figure["data"])
                self.assertIn("xaxis", figure["layout"])

    def test_report_without_data(self):
        models.Sleep.objects.all().delete()
        path = f"/children/{self.child.slug}/reports/sleep/pattern/"
        self.assertIsNone(self.get(path)["figure"])

    def test_first_visit_without_children(self):
        models.Child.objects.all().delete()
        self.assertEqual(self.get("/dashboard/")["redirect"], "/welcome/")


class FormTestCase(UiTestCase):
    def test_add_and_update_and_delete(self):
        data = {
            "child": self.child.pk,
            "time": self.now(minutes=1),
            "wet": "on",
            "tags": '"first","second"',
        }
        result = self.post("/changes/add/", data)
        self.assertEqual(result["redirect"], "/changes/")
        self.assertEqual(result["messages"][0]["level"], "success")
        change = models.DiaperChange.objects.latest("pk")
        self.assertEqual(set(change.tags.names()), {"first", "second"})

        path = f"/changes/{change.pk}/"
        fields = {
            field["name"]: field
            for fieldset in self.get(path)["form"]["fieldsets"]
            for field in fieldset["fields"]
        }
        self.assertTrue(fields["wet"]["value"])
        self.assertEqual(fields["child"]["value"], str(self.child.pk))
        self.assertEqual(fields["child"]["choices"][-1]["label"], str(self.child))
        self.assertEqual(len(fields["tags"]["value"]), 2)

        self.post(path, {**data, "color": "green"})
        change.refresh_from_db()
        self.assertEqual(change.color, "green")

        self.assertEqual(self.post(f"{path}delete/")["redirect"], "/changes/")
        self.assertFalse(models.DiaperChange.objects.filter(pk=change.pk).exists())

    def test_errors(self):
        result = self.post(
            "/sleep/add/",
            {
                "child": self.child.pk,
                "start": self.now(minutes=1),
                "end": self.now(minutes=9),
            },
            status=422,
        )
        self.assertEqual(
            result["errors"]["__all__"], ["Start time must come before end time."]
        )

    def test_errors_are_safe_html(self):
        result = self.post(
            "/changes/add/", {"child": "<script>", "time": "<b>"}, status=422
        )
        self.assertNotIn("<script>", json.dumps(result))
        self.assertNotIn("<b>", json.dumps(result))

    def test_child_with_picture(self):
        gif = (
            b"GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04"
            b"\x00\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D"
            b"\x01\x00;"
        )
        self.post(
            "/children/add/",
            {
                "first_name": "With",
                "last_name": "Picture",
                "birth_date": "2024-01-01",
                "picture": SimpleUploadedFile("a.gif", gif, "image/gif"),
            },
        )
        child = models.Child.objects.get(first_name="With")
        self.addCleanup(child.picture.delete, save=False)
        picture = self.get(f"/children/{child.slug}/")["child"]["picture"]
        self.assertIn("/media/", picture)

        path = f"/children/{child.slug}/delete/"
        self.post(path, {"confirm_name": "Someone Else"}, status=422)
        self.post(path, {"confirm_name": "With Picture"})
        self.assertFalse(models.Child.objects.filter(pk=child.pk).exists())

    def test_requires_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        response = client.post("/ui/api/timers/add/quick/")
        self.assertEqual(response.status_code, 403)
        token = client.get("/ui/api/session/").json()["csrf"]
        response = client.post(
            "/ui/api/timers/add/quick/", headers={"X-CSRFToken": token}
        )
        self.assertEqual(response.status_code, 200)


class TimerTestCase(UiTestCase):
    def test_timer_becomes_an_entry(self):
        path = self.post("/timers/add/quick/", {"child": self.child.pk})["redirect"]
        timer = models.Timer.objects.latest("pk")
        self.assertEqual(path, f"/timers/{timer.pk}/")
        self.assertEqual(self.get(path)["timer"]["child"]["slug"], self.child.slug)

        timer.start = timezone.now() - datetime.timedelta(hours=1)
        timer.save()
        self.assertEqual(self.get("/session/")["timers"][0]["elapsed"] // 60, 60)
        self.post(f"{path}restart/")
        self.assertLess(self.get(path)["timer"]["elapsed"], 60)

        models.Sleep.objects.all().delete()
        self.post(
            f"/sleep/add/?timer={timer.pk}",
            {
                "child": self.child.pk,
                "start": self.now(minutes=5),
                "end": self.now(),
            },
        )
        self.assertEqual(models.Sleep.objects.count(), 1)
        self.get(path, status=404)


class PermissionTestCase(UiTestCase):
    def test_read_only(self):
        self.client.force_login(self.create_user("reader", "READ_ONLY_GROUP_NAME"))
        permissions = self.get("/session/")["permissions"]
        self.assertTrue(all(name.startswith("core.view_") for name in permissions))
        self.get("/feedings/")
        self.get("/feedings/add/", status=403)
        self.post("/feedings/add/", status=403)
        feeding = models.Feeding.objects.first()
        self.post(f"/feedings/{feeding.pk}/delete/", status=403)
        self.assertTrue(models.Feeding.objects.filter(pk=feeding.pk).exists())

    def test_caregiver(self):
        self.client.force_login(self.create_user("nanny", "CAREGIVER_GROUP_NAME"))
        self.get("/feedings/add/")
        self.get("/pumping/", status=403)
        cards = self.get(f"/children/{self.child.slug}/dashboard/")["cards"]
        self.assertIn("feeding", [card["type"] for card in cards])
        self.assertNotIn("pumping", [card["type"] for card in cards])

    def test_staff_pages(self):
        self.client.force_login(self.create_user("parent"))
        for path in ("/users/", "/users/add/", "/settings/", "/tags/"):
            with self.subTest(path=path):
                self.get(path, status=403)
        self.post("/settings/", status=403)


class AccountTestCase(UiTestCase):
    def test_login_and_logout(self):
        self.assertIn("redirect", self.post("/logout/"))
        self.get("/feedings/", status=401)
        credentials = {"username": "tester", "password": "wrong"}
        self.assertIn("__all__", self.post("/login/", credentials, 422)["errors"])
        credentials["password"] = "Very-secret-1"
        self.assertIn("redirect", self.post("/login/", credentials))
        self.get("/feedings/")

    @override_settings(AXES_ENABLED=True, AXES_FAILURE_LIMIT=1)
    def test_lockout(self):
        self.client.logout()
        credentials = {"username": "tester", "password": "wrong"}
        self.post(
            "/login/", credentials, 429, headers={"X-Requested-With": "XMLHttpRequest"}
        )

    def test_password_reset(self):
        self.user.email = "tester@example.com"
        self.user.save()
        self.client.logout()
        self.post("/reset/", {"email": self.user.email})
        path = re.search(r"/ui(/reset/\S+)", mail.outbox[0].body)[1]

        # The token moves from the URL to the session.
        path = self.get(path)["redirect"]
        self.assertIsNotNone(self.get(path)["form"])
        password = "Another-secret-2"
        data = {"new_password1": password, "new_password2": "different"}
        self.post(path, data, status=422)
        self.post(path, {**data, "new_password2": password})
        self.assertTrue(self.client.login(username="tester", password=password))
        self.client.logout()
        self.assertIsNone(self.get("/reset/a/b/")["form"])

    def test_password(self):
        data = {
            "old_password": "wrong",
            "new_password1": "Another-secret-2",
            "new_password2": "Another-secret-2",
        }
        errors = self.post("/user/password/", data, status=422)["errors"]
        self.assertIn("old_password", errors)
        self.post("/user/password/", {**data, "old_password": "Very-secret-1"})
        # Still signed in.
        self.get("/feedings/")

    def test_settings(self):
        data = {
            "first_name": "Ada",
            "last_name": "",
            "email": "",
            "language": "fr",
            "timezone": "Europe/Paris",
            "pagination_count": 25,
            "dashboard_refresh_rate": "0:01:00",
            "dashboard_hide_age": "",
        }
        errors = self.post("/user/settings/", {**data, "language": "nope"}, status=422)[
            "errors"
        ]
        self.assertEqual(list(errors), ["language"])

        response = self.client.post(
            "/ui/api/user/settings/", data, headers={"Accept": "application/json"}
        )
        self.assertEqual(response.json(), {"redirect": "/user/settings/"})
        self.assertEqual(response.cookies[settings.LANGUAGE_COOKIE_NAME].value, "fr")
        session = self.get("/session/")
        self.assertEqual(session["user"]["name"], "Ada")
        self.assertEqual(session["language"], "fr")
        self.assertEqual(len(session["messages"]), 1)

    def test_api_key(self):
        key = self.get("/user/settings/")["api_key"]
        self.assertEqual(self.get("/user/add-device/")["api_key"], key)
        self.post("/user/add-device/", {"api_key_regenerate": ""})
        self.assertNotEqual(self.get("/user/settings/")["api_key"], key)

    def test_users(self):
        data = {
            "username": "new",
            "password1": "Another-secret-2",
            "password2": "Another-secret-2",
            "is_active": "on",
            "is_read_only": "on",
        }
        self.post("/users/add/", {**data, "password2": "different"}, status=422)
        self.post("/users/add/", data)
        user = get_user_model().objects.get(username="new")
        row = next(
            row for row in self.get("/users/")["rows"] if row["username"] == "new"
        )
        self.assertTrue(row["is_read_only"])
        self.assertNotIn("password", row)
        self.assertFalse(self.get(f"/users/{user.pk}/edit/")["locked"])
        self.post(f"/users/{user.pk}/delete/")
        self.assertFalse(get_user_model().objects.filter(username="new").exists())

    def test_site_settings(self):
        form = self.get("/settings/")["form"]
        names = [field["name"] for field in form["fieldsets"][0]["fields"]]
        data = {name: "07:00:00" if "nap_start" in name else "on" for name in names}
        self.assertIn("redirect", self.post("/settings/", data))
        self.assertTrue(models.Sleep.settings.nap_start_min.hour == 7)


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

        data = self.get("/session/", headers=self.headers)
        picture = data["children"][0]["picture"]
        self.assertTrue(picture.startswith("/magic/sub/url/"), picture)

        result = self.post(
            "/timers/add/quick/", {"child": self.child.pk}, headers=self.headers
        )
        self.assertRegex(result["redirect"], r"^/timers/\d+/$")
