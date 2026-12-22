import asyncio
import logging
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Optional

from .buyer_chat_service import TRANSIENT_ERROR_REPLY, stream_buyer_chat_reply
from .buyer_store import BuyerStore
from .config import Settings

logger = logging.getLogger("4d_estates.buyer_run_manager")


@dataclass
class ActiveRun:
    run_id: str
    conversation_id: str
    buyer_id: str
    user_message: dict[str, Any]
    pinned_artifact_id: Optional[str] = None
    phase: str = "connecting"
    thought_text: str = ""
    partial_reply: str = ""
    subscribers: set[asyncio.Queue[Optional[dict[str, Any]]]] = field(
        default_factory=set
    )
    task: Optional[asyncio.Task[None]] = None
    done_future: Optional[asyncio.Future[dict[str, Any]]] = None

    def broadcast(self, event: Optional[dict[str, Any]]) -> None:
        for q in list(self.subscribers):
            q.put_nowait(event)

    def snapshot_event(self) -> dict[str, Any]:
        return {
            "type": "snapshot",
            "run_id": self.run_id,
            "phase": self.phase,
            "thought": self.thought_text,
            "reply": self.partial_reply,
            "user_message": self.user_message,
        }


class BuyerRunManager:
    """Manages detached buyer chat runs so responses survive refresh, disconnect, and tab switches."""

    def __init__(self) -> None:
        self._active_runs: dict[str, ActiveRun] = {}
        self._lock = asyncio.Lock()

    def is_running(self, conversation_id: str) -> bool:
        return conversation_id in self._active_runs

    def overlay_state(
        self, conversation_id: str, state: dict[str, Any]
    ) -> dict[str, Any]:
        active = self._active_runs.get(conversation_id)
        if active is None or state.get("active_run") is None:
            return state
        run = dict(state["active_run"])
        if run.get("id") == active.run_id and run.get("status") == "running":
            run["phase"] = active.phase
            run["thought_text"] = active.thought_text
            run["partial_reply"] = active.partial_reply
            updated = dict(state)
            updated["active_run"] = run
            updated["can_send"] = False
            updated["pending_retry_message_id"] = None
            return updated
        return state

    async def start_new_message_run(
        self,
        *,
        settings: Settings,
        store: BuyerStore,
        buyer: dict[str, Any],
        conversation_id: str,
        content: str,
        pinned_artifact_id: Optional[str] = None,
        initial_subscriber: Optional[asyncio.Queue[Optional[dict[str, Any]]]] = None,
    ) -> tuple[dict[str, Any], dict[str, Any], ActiveRun]:
        buyer_id = str(buyer["id"])
        async with self._lock:
            conv = store.get_conversation(buyer_id, conversation_id)
            if conv is None:
                raise LookupError("Conversation not found.")

            if conversation_id in self._active_runs:
                raise RuntimeError("CONVERSATION_LOCKED")

            history = store.list_messages(buyer_id, conversation_id) or []
            if history and history[-1]["role"] == "user":
                raise RuntimeError("CONVERSATION_LOCKED")

            cleaned = content.strip()
            user_msg = store.add_message(
                conversation_id=conversation_id,
                role="user",
                content=cleaned,
                update_title_if_new=cleaned[:48],
            )
            run = store.create_chat_run(
                conversation_id=conversation_id,
                buyer_id=buyer_id,
                user_message_id=user_msg["id"],
                pinned_artifact_id=pinned_artifact_id,
            )
            active = self._spawn_run(
                settings=settings,
                store=store,
                buyer=buyer,
                conversation_id=conversation_id,
                history=history,
                user_msg=user_msg,
                run=run,
                pinned_artifact_id=pinned_artifact_id,
                initial_subscriber=initial_subscriber,
            )
            return user_msg, run, active

    async def start_retry_run(
        self,
        *,
        settings: Settings,
        store: BuyerStore,
        buyer: dict[str, Any],
        conversation_id: str,
        initial_subscriber: Optional[asyncio.Queue[Optional[dict[str, Any]]]] = None,
    ) -> tuple[dict[str, Any], dict[str, Any], ActiveRun]:
        buyer_id = str(buyer["id"])
        async with self._lock:
            conv = store.get_conversation(buyer_id, conversation_id)
            if conv is None:
                raise LookupError("Conversation not found.")

            if conversation_id in self._active_runs:
                raise RuntimeError("CONVERSATION_LOCKED")

            messages = store.list_messages(buyer_id, conversation_id) or []
            if not messages or messages[-1]["role"] != "user":
                raise ValueError("NOTHING_TO_RETRY")

            user_msg = messages[-1]
            history = messages[:-1]
            prev_run = store.get_latest_chat_run(conversation_id)
            pinned_artifact_id = (
                str(prev_run["pinned_artifact_id"])
                if prev_run and prev_run.get("pinned_artifact_id")
                else None
            )

            run = store.create_chat_run(
                conversation_id=conversation_id,
                buyer_id=buyer_id,
                user_message_id=user_msg["id"],
                pinned_artifact_id=pinned_artifact_id,
            )
            active = self._spawn_run(
                settings=settings,
                store=store,
                buyer=buyer,
                conversation_id=conversation_id,
                history=history,
                user_msg=user_msg,
                run=run,
                pinned_artifact_id=pinned_artifact_id,
                initial_subscriber=initial_subscriber,
            )
            return user_msg, run, active

    def _spawn_run(
        self,
        *,
        settings: Settings,
        store: BuyerStore,
        buyer: dict[str, Any],
        conversation_id: str,
        history: list[dict[str, Any]],
        user_msg: dict[str, Any],
        run: dict[str, Any],
        pinned_artifact_id: Optional[str],
        initial_subscriber: Optional[asyncio.Queue[Optional[dict[str, Any]]]] = None,
    ) -> ActiveRun:
        loop = asyncio.get_running_loop()
        active = ActiveRun(
            run_id=run["id"],
            conversation_id=conversation_id,
            buyer_id=str(buyer["id"]),
            user_message=user_msg,
            pinned_artifact_id=pinned_artifact_id,
            done_future=loop.create_future(),
        )
        if initial_subscriber is not None:
            active.subscribers.add(initial_subscriber)
        self._active_runs[conversation_id] = active
        live_artifacts = store.list_live_artifacts_with_assets()
        active.task = loop.create_task(
            self._execute_run(
                active=active,
                settings=settings,
                store=store,
                buyer=buyer,
                history=history,
                live_artifacts=live_artifacts,
            )
        )
        return active

    async def _execute_run(
        self,
        *,
        active: ActiveRun,
        settings: Settings,
        store: BuyerStore,
        buyer: dict[str, Any],
        history: list[dict[str, Any]],
        live_artifacts: list[dict[str, Any]],
    ) -> None:
        outcome: dict[str, Any]
        last_persisted_reply_len = 0
        last_persisted_thought_len = 0

        try:
            async for evt in stream_buyer_chat_reply(
                settings=settings,
                buyer=buyer,
                history=history,
                query=str(active.user_message["content"]),
                live_artifacts=live_artifacts,
                pinned_artifact_id=active.pinned_artifact_id,
            ):
                etype = evt.get("type")
                if etype == "status":
                    phase = str(evt.get("phase") or active.phase)
                    active.phase = phase
                    store.update_chat_run(active.run_id, phase=phase)
                    active.broadcast(evt)
                elif etype == "thought_delta":
                    text = str(evt.get("text") or "")
                    if text:
                        active.thought_text += text
                        if (
                            last_persisted_thought_len == 0
                            or len(active.thought_text) - last_persisted_thought_len >= 60
                        ):
                            store.update_chat_run(
                                active.run_id, thought_text=active.thought_text
                            )
                            last_persisted_thought_len = len(active.thought_text)
                        active.broadcast(evt)
                elif etype == "reply_delta":
                    text = str(evt.get("text") or "")
                    if text:
                        active.phase = "responding"
                        active.partial_reply += text
                        if (
                            last_persisted_reply_len == 0
                            or len(active.partial_reply) - last_persisted_reply_len >= 80
                        ):
                            store.update_chat_run(
                                active.run_id,
                                phase="responding",
                                partial_reply=active.partial_reply,
                            )
                            last_persisted_reply_len = len(active.partial_reply)
                        active.broadcast(evt)
                elif etype == "result":
                    reply_text = str(evt.get("reply_text") or "").strip()
                    assistant_msg = store.add_message(
                        conversation_id=active.conversation_id,
                        role="assistant",
                        content=reply_text,
                        matched_cards=list(evt.get("cards") or []),
                        follow_ups=list(evt.get("follow_ups") or []),
                    )
                    store.update_chat_run(
                        active.run_id,
                        status="completed",
                        phase="done",
                        thought_text=active.thought_text,
                        partial_reply=reply_text,
                        assistant_message_id=assistant_msg["id"],
                        error_message=None,
                    )
                    outcome = {
                        "type": "done",
                        "user_message": active.user_message,
                        "assistant_message": assistant_msg,
                        "fallback": bool(evt.get("fallback", False)),
                    }
                    active.broadcast(outcome)
                    if active.done_future and not active.done_future.done():
                        active.done_future.set_result(outcome)
                    return
                elif etype == "failed":
                    detail = str(evt.get("detail") or TRANSIENT_ERROR_REPLY)
                    store.update_chat_run(
                        active.run_id,
                        status="failed",
                        phase="failed",
                        thought_text=active.thought_text,
                        partial_reply=active.partial_reply,
                        error_message=detail,
                    )
                    outcome = {
                        "type": "error",
                        "detail": detail,
                        "retryable": True,
                        "user_message_id": active.user_message["id"],
                    }
                    active.broadcast(outcome)
                    if active.done_future and not active.done_future.done():
                        active.done_future.set_result(outcome)
                    return

            # Stream finished without explicit result/failed
            detail = TRANSIENT_ERROR_REPLY
            store.update_chat_run(
                active.run_id,
                status="failed",
                phase="failed",
                thought_text=active.thought_text,
                partial_reply=active.partial_reply,
                error_message=detail,
            )
            outcome = {
                "type": "error",
                "detail": detail,
                "retryable": True,
                "user_message_id": active.user_message["id"],
            }
            active.broadcast(outcome)
            if active.done_future and not active.done_future.done():
                active.done_future.set_result(outcome)
        except Exception:
            logger.exception("Unhandled error in background buyer chat run %s", active.run_id)
            detail = TRANSIENT_ERROR_REPLY
            try:
                store.update_chat_run(
                    active.run_id,
                    status="failed",
                    phase="failed",
                    thought_text=active.thought_text,
                    partial_reply=active.partial_reply,
                    error_message=detail,
                )
            except Exception:
                logger.exception("Failed updating run status in SQLite")
            outcome = {
                "type": "error",
                "detail": detail,
                "retryable": True,
                "user_message_id": active.user_message["id"],
            }
            active.broadcast(outcome)
            if active.done_future and not active.done_future.done():
                active.done_future.set_result(outcome)
        finally:
            active.broadcast(None)
            async with self._lock:
                if self._active_runs.get(active.conversation_id) is active:
                    self._active_runs.pop(active.conversation_id, None)

    async def wait_for_run(self, active: ActiveRun) -> dict[str, Any]:
        assert active.done_future is not None
        return await active.done_future

    async def iter_subscriber_queue(
        self,
        active: ActiveRun,
        subscriber: asyncio.Queue[Optional[dict[str, Any]]],
    ) -> AsyncIterator[dict[str, Any]]:
        try:
            while True:
                event = await subscriber.get()
                if event is None:
                    break
                yield event
        finally:
            active.subscribers.discard(subscriber)

    async def iter_events(
        self,
        *,
        conversation_id: str,
        buyer_id: str,
        store: BuyerStore,
        include_snapshot: bool = True,
    ) -> AsyncIterator[dict[str, Any]]:
        subscriber: asyncio.Queue[Optional[dict[str, Any]]] = asyncio.Queue()
        active: Optional[ActiveRun] = None

        async with self._lock:
            active = self._active_runs.get(conversation_id)
            if active is not None and active.buyer_id == buyer_id:
                active.subscribers.add(subscriber)
                snap = active.snapshot_event() if include_snapshot else None
            else:
                active = None
                snap = None

        if active is not None:
            try:
                if snap is not None:
                    yield snap
                while True:
                    event = await subscriber.get()
                    if event is None:
                        break
                    yield event
            finally:
                active.subscribers.discard(subscriber)
            return

        # No active in-memory run — settle from durable SQLite state
        state = store.get_conversation_state(buyer_id, conversation_id)
        if state is None:
            yield {
                "type": "error",
                "detail": "Conversation not found.",
                "retryable": False,
            }
            return

        latest_run = store.get_latest_chat_run(conversation_id)
        msgs = state["messages"]
        pending_retry_id = state["pending_retry_message_id"]

        if pending_retry_id:
            err_msg = (
                latest_run.get("error_message")
                if latest_run and latest_run.get("status") == "failed"
                else None
            ) or TRANSIENT_ERROR_REPLY
            yield {
                "type": "error",
                "detail": err_msg,
                "retryable": True,
                "user_message_id": pending_retry_id,
            }
            return

        if latest_run and latest_run.get("status") == "completed" and msgs:
            assistant_id = latest_run.get("assistant_message_id")
            user_id = latest_run.get("user_message_id")
            assistant_msg = next((m for m in msgs if m["id"] == assistant_id), None)
            user_msg = next((m for m in msgs if m["id"] == user_id), None)
            if assistant_msg and user_msg:
                yield {
                    "type": "done",
                    "user_message": user_msg,
                    "assistant_message": assistant_msg,
                    "fallback": False,
                }
                return

        yield {"type": "idle"}
