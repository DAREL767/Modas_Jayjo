from typing import Any
from uuid import uuid4

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.infrastructure.mongodb.collections import get_users_collection
from app.modules.users.errors import DuplicateUserError, InvalidUserIdError, OwnerProtectedError
from app.modules.users.ports import UserDocument
from app.modules.auth.errors import GoogleIdentityConflictError


class UserRepository:
    """MongoDB adapter implementing user persistence operations."""

    @staticmethod
    def _users():
        return get_users_collection()

    @staticmethod
    def _object_id(user_id: str) -> ObjectId:
        if not ObjectId.is_valid(user_id):
            raise InvalidUserIdError
        return ObjectId(user_id)

    async def get_by_username(self, username: str) -> UserDocument | None:
        return await self._users().find_one({"username": username})

    async def get_by_google_subject(self, subject: str) -> UserDocument | None:
        return await self._users().find_one(
            {"google_sub": subject}, {"password": 0}
        )

    async def link_google_subject(
        self, user_id: str, subject: str, *, expected_email: str | None = None,
        expected_session_version: str | None = None,
    ) -> UserDocument | None:
        query = {
            "_id": self._object_id(user_id),
            "is_active": {"$ne": False},
            "$or": [{"google_sub": {"$exists": False}}, {"google_sub": None}],
        }
        if expected_email is not None:
            query.update(email=expected_email, session_version=expected_session_version)
        try:
            return await self._users().find_one_and_update(
                query,
                {"$set": {"google_sub": subject}},
                return_document=ReturnDocument.AFTER,
                projection={"password": 0},
            )
        except DuplicateKeyError as exc:
            raise GoogleIdentityConflictError from exc

    async def exists_by_role(self, role: str) -> bool:
        return await self._users().find_one({"role": role}) is not None

    async def count_active_admins(self) -> int:
        return await self._users().count_documents(
            {"role": "admin", "is_active": {"$ne": False}}
        )

    async def exists_by_username_or_email(
        self, username: str, email: str, *, exclude_user_id: str | None = None
    ) -> bool:
        query: dict[str, Any] = {
            "$or": [{"username": username}, {"email": email}]
        }
        if exclude_user_id is not None:
            query["_id"] = {"$ne": self._object_id(exclude_user_id)}
        return await self._users().find_one(query, {"_id": 1}) is not None

    async def create(self, user_data: UserDocument) -> UserDocument:
        users = self._users()
        try:
            result = await users.insert_one(user_data)
        except DuplicateKeyError as exc:
            raise DuplicateUserError from exc
        created = await users.find_one({"_id": result.inserted_id})
        if created is None:
            raise RuntimeError("MongoDB insert completed but the user could not be read")
        return created

    async def get_by_id(self, user_id: str) -> UserDocument | None:
        return await self._users().find_one({"_id": self._object_id(user_id)})

    async def list_all(
        self, *, skip: int = 0, limit: int = 50, is_active: bool | None = None
    ) -> list[UserDocument]:
        query = {} if is_active is None else {"is_active": is_active}
        cursor = self._users().find(query, {"password": 0}).sort("_id", 1)
        return [user async for user in cursor.skip(skip).limit(limit)]

    async def update_by_id(
        self, user_id: str, changes: UserDocument
    ) -> UserDocument | None:
        query = {"_id": self._object_id(user_id)}
        removes_access = changes.get("is_active") is False or ("role" in changes and changes["role"] != "admin")
        if removes_access:
            query["is_owner"] = {"$ne": True}
        try:
            updated = await self._users().find_one_and_update(
                query, {"$set": changes},
                return_document=ReturnDocument.AFTER,
                projection={"password": 0},
            )
        except DuplicateKeyError as exc:
            raise DuplicateUserError from exc
        if updated is None and removes_access:
            owner = await self._users().find_one({"_id": query["_id"], "is_owner": True}, {"_id": 1})
            if owner:
                raise OwnerProtectedError
        return updated

    async def deactivate_by_id(self, user_id: str) -> bool:
        result = await self._users().update_one(
            {"_id": self._object_id(user_id), "is_active": {"$ne": False}, "is_owner": {"$ne": True}},
            {"$set": {"is_active": False, "session_version": uuid4().hex}},
        )
        if result.matched_count:
            return True
        existing = await self._users().find_one(
            {"_id": self._object_id(user_id)}, {"_id": 1, "is_owner": 1}
        )
        if existing and existing.get("is_owner") is True:
            raise OwnerProtectedError
        return existing is not None
