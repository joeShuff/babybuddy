# -*- coding: utf-8 -*-
import datetime
import json
import re
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from django.urls import clear_script_prefix, set_script_prefix
from django.utils import timezone

from core import models
from reports import urls as reports_urls
from ui.urls import page_patterns


class UiTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("fake", verbosity=0, children=2, days=3)
        cls.child = models.Child.objects.first()
        cls.dashboard = f"/children/{cls.child.slug}/dashboard/"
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
        response = self.client.get(f"/ui{path}", **kwargs)
        self.assertEqual(response.status_code, status, path)
        return response.json()

    def post(self, path, data=None, status=200, **kwargs):
        response = self.client.post(f"/ui{path}", data or {}, **kwargs)
        self.assertEqual(response.status_code, status, path)
        return response.json()

    @staticmethod
    def now(**ago):
        time = timezone.localtime() - datetime.timedelta(**ago)
        return time.strftime("%Y-%m-%dT%H:%M:%S")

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

    def test_missing_page_opens_in_the_classic_ui(self):
        for path in ("admin/?page=1", "nothing/here/"):
            with self.subTest(path=path):
                response = self.client.get(f"/ui/{path}")
                self.assertEqual(response.url, f"/{path}")

    def test_switch_on_missing_page_opens_the_dashboard(self):
        self.assertEqual(self.switch("new", "/admin/?page=1").url, "/ui/")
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
        self.get("/session/", status=401)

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
        self.get("/api/nothing/", status=404)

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


class LayoutTestCase(UiTestCase):
    default = {"order": [], "show": [], "hide": []}

    def layout(self):
        return self.get("/session/")["layout"]

    def test_save_and_reset(self):
        self.assertEqual(self.layout(), self.default)
        layout = {
            "order": ["sleep", "_statistics", "feeding"],
            "show": ["pumping"],
            "hide": ["_statistics"],
        }
        self.post("/layout/", layout)
        self.assertEqual(self.layout(), layout)
        self.post("/layout/")
        self.assertEqual(self.layout(), self.default)

    def test_each_user_has_their_own(self):
        self.post("/layout/", {"hide": ["sleep"]})
        # Also for those who can not change anything else.
        self.client.force_login(self.create_user("reader", "READ_ONLY_GROUP_NAME"))
        self.assertEqual(self.layout(), self.default)
        self.post("/layout/", {"hide": ["feeding"]})
        self.assertEqual(self.layout()["hide"], ["feeding"])
        self.client.force_login(self.user)
        self.assertEqual(self.layout()["hide"], ["sleep"])

    def test_refuses_too_much(self):
        self.post("/layout/", {"order": ["a"] * 101}, status=400)
        self.post("/layout/", {"hide": ["a" * 51]}, status=400)
        self.assertEqual(self.layout(), self.default)

    def test_requires_login(self):
        self.client.logout()
        self.post("/layout/", {"hide": ["sleep"]}, status=401)


class PageTestCase(UiTestCase):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        models.Timer.objects.create(user=cls.user, start=timezone.now())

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
        slug = (
            models.Tag.objects.first().slug
            if pattern.startswith("tags")
            else self.child.slug
        )
        return "/" + re.sub(r"<(\w+:)?slug>", slug, pattern)

    def get_paths(self):
        return [
            self.fill(str(page.pattern))
            for page in page_patterns
            if not str(page.pattern).startswith(("login", "reset"))
        ]

    def test_every_page(self):
        for path in self.get_paths():
            with self.subTest(path=path):
                self.assertNotIn("<", path)
                self.assertContains(self.client.get(f"/ui{path}"), '<div id="root"')
                self.get(f"/api{path}")

    def test_every_page_is_private(self):
        self.client.logout()
        for path in self.get_paths():
            with self.subTest(path=path):
                self.assertIn("/login/", self.client.get(f"/ui{path}").url)
                self.assertEqual(self.get(f"/api{path}", 401), {"messages": []})
                self.assertEqual(self.post(f"/api{path}", status=401), {"messages": []})

    def test_timeline(self):
        base = f"/api/children/{self.child.slug}/"
        change = models.DiaperChange.objects.filter(child=self.child).latest("time")
        change.time = timezone.now()
        change.save()
        data = self.get(base)
        self.assertEqual(data["child"]["name"], str(self.child))
        self.assertIsNone(data["next"])
        paths = [event["edit_path"] for event in data["events"]]
        self.assertIn(f"/changes/{change.pk}/", paths)
        self.assertIsNotNone(self.get(f"{base}?date=2020-01-01")["next"])
        self.assertIsNotNone(self.get("/api/timeline/?date=2020-01-01")["next"])

    def test_list(self):
        data = self.get("/api/feedings/?page=1")
        feeding = models.Feeding.objects.order_by("-start").first()
        row = data["rows"][0]
        self.assertEqual(row["id"], feeding.pk)
        self.assertEqual(row["child"]["name"], str(feeding.child))
        self.assertEqual(row["method"], feeding.get_method_display())
        self.assertIn("method", [field["name"] for field in data["filters"]])

        method = feeding.method
        data = self.get(f"/api/feedings/?method={method}")
        self.assertEqual(
            {row["method"] for row in data["rows"]}, {feeding.get_method_display()}
        )

    def test_reports(self):
        reports = [
            str(pattern.pattern).replace("<str:slug>", self.child.slug)
            for pattern in reports_urls.urlpatterns
            if not str(pattern.pattern).endswith("reports")
        ]
        self.assertGreater(len(reports), 20)
        for report in reports:
            with self.subTest(report=report):
                figure = self.get(f"/api/{report}")["figure"]
                self.assertTrue(figure["data"])
                self.assertIn("xaxis", figure["layout"])

    def test_report_without_data(self):
        models.Sleep.objects.all().delete()
        path = f"/api/children/{self.child.slug}/reports/sleep/pattern/"
        self.assertIsNone(self.get(path)["figure"])


class FormTestCase(UiTestCase):
    def test_add_and_update_and_delete(self):
        data = {
            "child": self.child.pk,
            "start": self.now(minutes=9),
            "end": self.now(minutes=1),
            "type": "formula",
            "method": "bottle",
            "tags": '"first","second"',
        }
        models.Feeding.objects.all().delete()
        result = self.post("/api/feedings/add/", data)
        self.assertEqual(result["redirect"], "/feedings/")
        self.assertEqual(result["messages"][0]["level"], "success")
        feeding = models.Feeding.objects.get()
        self.assertEqual(set(feeding.tags.names()), {"first", "second"})

        path = f"/api/feedings/{feeding.pk}/"
        fields = {
            field["name"]: field
            for fieldset in self.get(path)["form"]["fieldsets"]
            for field in fieldset["fields"]
        }
        self.assertEqual(fields["method"]["value"], "bottle")
        self.assertEqual(fields["child"]["value"], str(self.child.pk))
        self.assertIn(
            str(self.child), [choice["label"] for choice in fields["child"]["choices"]]
        )
        self.assertEqual(len(fields["tags"]["value"]), 2)

        self.post(path, {**data, "amount": "120"})
        feeding.refresh_from_db()
        self.assertEqual(feeding.amount, 120)

        self.assertEqual(self.post(f"{path}delete/")["redirect"], "/feedings/")
        self.assertFalse(models.Feeding.objects.exists())

    def test_errors(self):
        result = self.post(
            "/api/feedings/add/",
            {
                "child": self.child.pk,
                "start": self.now(minutes=1),
                "end": self.now(minutes=9),
                "type": "formula",
                "method": "bottle",
            },
            status=422,
        )
        self.assertEqual(
            result["errors"]["__all__"], ["Start time must come before end time."]
        )

    def test_errors_are_safe_html(self):
        result = self.post(
            "/api/feedings/add/", {"child": "<script>", "start": "<b>"}, status=422
        )
        self.assertNotIn("<script>", json.dumps(result))
        self.assertNotIn("<b>", json.dumps(result))

    def test_requires_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        path = f"/ui/api/feedings/{models.Feeding.objects.first().pk}/delete/"
        self.assertEqual(client.post(path).status_code, 403)
        token = client.get("/ui/session/").json()["csrf"]
        response = client.post(path, headers={"X-CSRFToken": token})
        self.assertEqual(response.status_code, 200)

    def test_read_only(self):
        self.client.force_login(self.create_user("reader", "READ_ONLY_GROUP_NAME"))
        self.get("/api/feedings/")
        self.get("/api/feedings/add/", status=403)
        self.post("/api/feedings/add/", status=403)
        feeding = models.Feeding.objects.first()
        self.post(f"/api/feedings/{feeding.pk}/delete/", status=403)
        self.assertTrue(models.Feeding.objects.filter(pk=feeding.pk).exists())

    def test_diaper_change_contents(self):
        change = models.DiaperChange.objects.order_by("-time").first()
        row = self.get("/api/changes/")["rows"][0]
        self.assertEqual((row["wet"], row["solid"]), (change.wet, change.solid))
        layouts = [
            fieldset["layout"]
            for fieldset in self.get("/api/changes/add/")["form"]["fieldsets"]
        ]
        self.assertIn("choices", layouts)

    def test_sleep_nap(self):
        sleep = models.Sleep.objects.order_by("-start").first()
        self.assertIs(self.get("/api/sleep/")["rows"][0]["nap"], sleep.nap)

    def test_medication_dosage(self):
        models.Medication.objects.create(
            child=self.child,
            name="Ibuprofen",
            dosage=2.5,
            dosage_unit="ml",
            time=timezone.now(),
        )
        row = self.get("/api/medication/")["rows"][0]
        self.assertEqual(row["medication"], "Ibuprofen")
        self.assertTrue(row["dosage"].startswith("2.5 "))

    GIF = (
        b"GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04"
        b"\x00\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D"
        b"\x01\x00;"
    )

    def test_note_with_image(self):
        self.post(
            "/api/notes/add/",
            {
                "child": self.child.pk,
                "note": "With an image",
                "time": self.now(minutes=1),
                "image": SimpleUploadedFile("a.gif", self.GIF, "image/gif"),
            },
        )
        note = models.Note.objects.get(note="With an image")
        self.addCleanup(note.image.delete, save=False)
        row = next(
            row for row in self.get("/api/notes/")["rows"] if row["id"] == note.pk
        )
        self.assertIn("/media/", row["image"]["url"])
        self.assertIn("/media/", row["image"]["thumbnail"])

    def test_child_with_picture(self):
        self.post(
            "/api/children/add/",
            {
                "first_name": "With",
                "last_name": "Picture",
                "birth_date": "2024-01-01",
                "picture": SimpleUploadedFile("a.gif", self.GIF, "image/gif"),
            },
        )
        child = models.Child.objects.get(first_name="With")
        self.addCleanup(child.picture.delete, save=False)
        picture = self.get(f"/api/children/{child.slug}/")["child"]["picture"]
        self.assertIn("/media/", picture)

        path = f"/api/children/{child.slug}/delete/"
        self.post(path, {"confirm_name": "Someone Else"}, status=422)
        self.post(path, {"confirm_name": "With Picture"})
        self.assertFalse(models.Child.objects.filter(pk=child.pk).exists())


class TimerTestCase(UiTestCase):
    def test_timer_becomes_an_entry(self):
        timer = models.Timer.objects.create(
            child=self.child,
            user=self.user,
            start=timezone.now() - datetime.timedelta(hours=1),
        )
        path = f"/api/timers/{timer.pk}/"
        data = self.get(path)["timer"]
        self.assertEqual(data["child"]["slug"], self.child.slug)
        self.assertEqual(data["elapsed"] // 60, 60)
        self.assertEqual(self.get("/api/timers/")["rows"][0]["user"], "tester")

        models.Sleep.objects.all().delete()
        self.post(
            f"/api/sleep/add/?timer={timer.pk}",
            {
                "child": self.child.pk,
                "start": self.now(minutes=5),
                "end": self.now(),
            },
        )
        self.assertEqual(models.Sleep.objects.count(), 1)
        self.get(path, status=404)


class QuickTestCase(UiTestCase):
    """
    Entries that are saved without filling in a form.
    """

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        for model in (
            models.DiaperChange,
            models.Feeding,
            models.Medication,
            models.Pumping,
            models.Sleep,
        ):
            model.objects.all().delete()

    def start(self, name, **kwargs):
        return models.Timer.objects.create(
            child=self.child,
            user=self.user,
            name=name,
            start=timezone.now() - datetime.timedelta(minutes=20),
            **kwargs,
        )

    def add(self, path, data=None, status=200, **params):
        query = {"child": self.child.slug, "quick": 1, **params}
        return self.post(f"/api/{path}/add/?{urlencode(query)}", data, status)

    def feed(self, minutes, **kwargs):
        time = timezone.now() - datetime.timedelta(minutes=minutes)
        return models.Feeding.objects.create(
            child=self.child, start=time, end=time, **kwargs
        )

    def habits(self):
        children = self.get("/session/")["children"]
        return next(c for c in children if c["slug"] == self.child.slug)["habits"]

    def fields(self, path):
        return {
            field["name"]: field["value"]
            for fieldset in self.get(path)["form"]["fieldsets"]
            for field in fieldset["fields"]
        }

    def test_change(self):
        saved = self.add("changes", {"wet": "on"})["saved"]
        change = models.DiaperChange.objects.get()
        self.assertEqual((change.pk, change.child), (saved, self.child))
        self.assertEqual((change.wet, change.solid), (True, False))
        self.assertLess(timezone.now() - change.time, datetime.timedelta(minutes=1))

    def test_start_and_stop_timer(self):
        saved = self.add("timers", {"child": self.child.pk, "name": "Sleep"})["saved"]
        timer = models.Timer.objects.get(pk=saved)
        self.assertEqual((timer.child, timer.user), (self.child, self.user))
        timer.start -= datetime.timedelta(minutes=30)
        timer.save()
        self.assertEqual(self.get("/session/")["timers"][0]["kind"], "Sleep")

        self.assertIn("saved", self.add("sleep", timer=timer.pk))
        sleep = models.Sleep.objects.get()
        self.assertEqual(sleep.start, timer.start.replace(microsecond=0))
        self.assertEqual(sleep.duration.total_seconds() // 60, 30)
        self.assertFalse(models.Timer.objects.filter(pk=timer.pk).exists())

    def test_undo_stop_starts_the_same_timer(self):
        self.start("Sleep")
        old = self.get("/session/")["timers"][0]
        self.add("sleep", timer=old["id"])
        self.add(
            "timers",
            {"child": old["child"]["id"], "name": old["label"], "start": old["start"]},
        )
        new = self.get("/session/")["timers"][0]
        for key in ("start", "label", "kind", "child"):
            self.assertEqual(new[key], old[key], key)

    def test_timer_kind(self):
        for name, kind in (
            ("left BREAST", "Left breast"),
            ("Tummy Time", "Tummy Time"),
            ("Walk", None),
            (None, None),
        ):
            timer = self.start(name)
            self.assertEqual(self.get("/session/")["timers"][0]["kind"], kind)
            timer.delete()

    def test_breastfeeding_timer(self):
        self.feed(300, type="fortified breast milk", method="right breast")
        self.feed(200, type="formula", method="bottle", amount=120)
        timer = self.start("Left breast")
        self.add("feedings", timer=timer.pk, method="left breast")
        feeding = models.Feeding.objects.latest("end")
        self.assertEqual(
            (feeding.method, feeding.type, feeding.amount),
            ("left breast", "fortified breast milk", None),
        )

    def test_missing_value_keeps_the_timer(self):
        timer = self.start("Pumping")
        errors = self.add("pumping", timer=timer.pk, status=422)["errors"]
        self.assertEqual(list(errors), ["amount"])
        self.assertTrue(models.Timer.objects.filter(pk=timer.pk).exists())

    def test_bottle_like_the_last(self):
        old = self.feed(200, type="formula", method="bottle", amount=120, notes="Old")
        old.tags.set(["night"])
        self.assertEqual(
            self.habits()["feeding"],
            {
                "breast": False,
                "bottle": {"id": old.pk, "type": "Formula", "amount": "120"},
            },
        )
        self.add("feedings/bottle", like=old.pk)
        new = models.Feeding.objects.latest("end")
        self.assertNotEqual(new.pk, old.pk)
        self.assertEqual((new.type, new.method, new.amount), ("formula", "bottle", 120))
        self.assertFalse(new.notes)
        self.assertEqual(list(new.tags.names()), ["night"])

    def test_medication_like_the_last(self):
        for hours, name, dosage in (
            (30, "Calpol", 2),
            (3, "calpol ", 2.5),
            (9, "D", 1),
        ):
            entry = models.Medication.objects.create(
                child=self.child,
                name=name,
                dosage=dosage,
                dosage_unit="ml",
                time=timezone.now() - datetime.timedelta(hours=hours),
                next_dose_interval=datetime.timedelta(hours=4, minutes=30),
            )
        medications = self.habits()["medications"]
        self.assertEqual([m["dosage"] for m in medications], ["2.5 ML", "1 ML"])
        self.assertIsNotNone(medications[0]["next"])
        self.assertIsNone(medications[1]["next"])

        fields = self.fields(f"/api/medication/add/?like={entry.pk}")
        self.assertEqual(fields["child"], str(self.child.pk))
        self.assertEqual(fields["name"], "D")
        self.assertEqual(float(fields["dosage"]), 1)
        self.assertEqual(fields["dosage_unit"], "ml")
        self.assertEqual(float(fields["next_dose_interval"]), 4.5)
        self.assertLess(self.now(minutes=1), fields["time"])

    def test_like_is_ignored_when_it_can_not_be_used(self):
        for like in ("0", "nope", "-1"):
            self.assertEqual(
                self.fields(f"/api/medication/add/?like={like}")["name"], ""
            )

    def test_forms_start_from_the_last_bottle(self):
        self.feed(200, type="formula", method="bottle", amount=90)
        fields = self.fields(f"/api/feedings/bottle/add/?child={self.child.slug}")
        self.assertEqual((fields["type"], float(fields["amount"])), ("formula", 90))

    def test_needs_permission(self):
        self.client.force_login(self.create_user("reader", "READ_ONLY_GROUP_NAME"))
        self.add("changes", {"wet": "on"}, status=403)
        self.assertFalse(models.DiaperChange.objects.exists())


class TagTestCase(UiTestCase):
    def test_tag(self):
        models.Feeding.objects.first().tags.set(["counted"])
        tag = models.Tag.objects.get(name="counted")
        data = self.get(f"/api/tags/{tag.slug}/")
        self.assertEqual(data["tag"]["name"], "counted")
        counts = {item["path"]: item["count"] for item in data["activities"]}
        self.assertEqual(counts["/feedings/"], 1)
        self.assertEqual(self.get(f"/api/tags/{tag.slug}/delete/")["items"], 1)
        names = [row["name"] for row in self.get("/api/tags/")["rows"]]
        self.assertIn("counted", names)


class SettingsTestCase(UiTestCase):
    def test_password(self):
        data = {
            "old_password": "wrong",
            "new_password1": "Another-secret-2",
            "new_password2": "Another-secret-2",
        }
        errors = self.post("/api/user/password/", data, status=422)["errors"]
        self.assertIn("old_password", errors)
        self.post("/api/user/password/", {**data, "old_password": "Very-secret-1"})
        # Still signed in.
        self.get("/api/feedings/")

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
        errors = self.post(
            "/api/user/settings/", {**data, "language": "nope"}, status=422
        )["errors"]
        self.assertEqual(list(errors), ["language"])

        response = self.client.post(
            "/ui/api/user/settings/", data, headers={"Accept": "application/json"}
        )
        self.assertEqual(response.json(), {"redirect": "/user/settings/"})
        self.assertEqual(response.cookies[settings.LANGUAGE_COOKIE_NAME].value, "fr")
        session = self.get("/session/")
        self.assertEqual(session["user"]["name"], "Ada")
        self.assertEqual(len(session["messages"]), 1)

    def test_api_key(self):
        key = self.get("/api/user/settings/")["api_key"]
        self.assertEqual(self.get("/api/user/add-device/")["api_key"], key)
        self.post("/api/user/add-device/", {"api_key_regenerate": ""})
        self.assertNotEqual(self.get("/api/user/settings/")["api_key"], key)

    def test_users(self):
        data = {
            "username": "new",
            "password1": "Another-secret-2",
            "password2": "Another-secret-2",
            "is_active": "on",
            "is_read_only": "on",
        }
        self.post("/api/users/add/", {**data, "password2": "different"}, status=422)
        self.post("/api/users/add/", data)
        user = get_user_model().objects.get(username="new")
        row = next(
            row for row in self.get("/api/users/")["rows"] if row["username"] == "new"
        )
        self.assertTrue(row["is_read_only"])
        self.assertNotIn("password", row)
        self.assertFalse(self.get(f"/api/users/{user.pk}/edit/")["locked"])
        self.post(f"/api/users/{user.pk}/delete/")
        self.assertFalse(get_user_model().objects.filter(username="new").exists())

    def test_staff_pages(self):
        self.client.force_login(self.create_user("parent"))
        paths = ("/users/", "/users/add/", "/settings/")
        for path in paths:
            with self.subTest(path=path):
                self.get(f"/api{path}", status=403)
        self.post("/api/settings/", status=403)

    def test_site_settings(self):
        form = self.get("/api/settings/")["form"]
        names = [field["name"] for field in form["fieldsets"][0]["fields"]]
        data = {name: "07:00:00" if "nap_start" in name else "on" for name in names}
        self.assertIn("redirect", self.post("/api/settings/", data))
        self.assertTrue(models.Sleep.settings.nap_start_min.hour == 7)


class AccountTestCase(UiTestCase):
    def setUp(self):
        super().setUp()
        self.client.logout()
        self.switch("new")

    def test_login_and_logout(self):
        # A page of the new UI that was opened when signed out.
        response = self.client.get(f"/ui{self.dashboard}", follow=True)
        path, query = response.redirect_chain[-1][0].split("?")
        self.assertEqual(path, "/ui/login/")
        self.assertContains(response, "csrf")

        credentials = {"username": "tester", "password": "wrong"}
        result = self.post(f"/api/login/?{query}", credentials, 422)
        self.assertIn("__all__", result["errors"])
        credentials["password"] = "Very-secret-1"
        result = self.post(f"/api/login/?{query}", credentials)
        self.assertEqual(result["redirect"], self.dashboard)
        self.assertRedirects(self.client.get("/ui/login/"), "/ui/")

        response = self.client.post("/logout/", follow=True)
        self.assertEqual(response.redirect_chain[-1][0], "/ui/login/")

    def test_login_stays_on_this_site(self):
        credentials = {"username": "tester", "password": "Very-secret-1"}
        path = "/api/login/?next=https://example.com/"
        self.assertEqual(self.post(path, credentials)["redirect"], "/")

    @override_settings(AXES_ENABLED=True, AXES_FAILURE_LIMIT=1)
    def test_lockout(self):
        self.post(
            "/api/login/",
            {"username": "tester", "password": "wrong"},
            429,
            headers={"X-Requested-With": "XMLHttpRequest"},
        )

    def test_password_reset(self):
        self.user.email = "tester@example.com"
        self.user.save()
        self.post("/api/reset/", {"email": self.user.email})
        path = re.search(r"https?://[^/]+(/reset/\S+)", mail.outbox[0].body)[1]
        self.assertRedirects(self.client.get(path), f"/ui{path}")

        # The token moves from the URL to the session.
        path = f"/api{self.get(f'/api{path}')['redirect']}"
        self.assertIsNotNone(self.get(path)["form"])
        password = "Another-secret-2"
        data = {"new_password1": password, "new_password2": "different"}
        self.post(path, data, status=422)
        self.post(path, {**data, "new_password2": password})
        self.assertTrue(self.client.login(username="tester", password=password))
        self.client.logout()
        self.assertIsNone(self.get("/api/reset/a/b/")["form"])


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

        response = self.client.get("/ui/nothing/", headers=self.headers)
        self.assertEqual(response.url, "/magic/sub/url/nothing/")
        self.switch("new")
        response = self.client.get(self.dashboard, headers=self.headers)
        self.assertEqual(response.url, f"/magic/sub/url/ui{self.dashboard}")
