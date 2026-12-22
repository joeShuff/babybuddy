# -*- coding: utf-8 -*-
COOKIE_NAME = "babybuddy_ui"
NEW = "new"


def prefers_new_ui(request):
    """
    Whether the React front end was chosen on this device.
    """
    return request.COOKIES.get(COOKIE_NAME) == NEW
