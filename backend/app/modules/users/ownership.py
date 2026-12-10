"""The owner is a protected account, not a role assignable through the API."""

INITIAL_OWNER_EMAIL = "sjoelstiven@gmail.com"


def is_owner(user: dict) -> bool:
    return user.get("is_owner") is True
