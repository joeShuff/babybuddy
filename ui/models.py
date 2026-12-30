# -*- coding: utf-8 -*-
from django.conf import settings
from django.db import models


class HomeLayout(models.Model):
    """
    How a user arranged the home page. It is not part of the user's settings, so
    that the classic UI and its migrations do not depend on this front end.
    """

    # The parts of a layout, each a list of ids of sections. What is in neither
    # `show` nor `hide` is up to the front end.
    PARTS = ("order", "show", "hide")

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+"
    )
    layout = models.JSONField(default=dict)

    def __str__(self):
        return f"{self.user}'s home page"

    @classmethod
    def get_for(cls, user):
        saved = cls.objects.filter(user=user).first()
        layout = saved.layout if saved else {}
        return {part: layout.get(part, []) for part in cls.PARTS}
