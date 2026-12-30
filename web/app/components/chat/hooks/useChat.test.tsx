import { describe, expect, test } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "../../../../tests/setup";
import { streamResponse } from "../../../../tests/helpers/sseResponse";
import { SWRConfig } from "swr";
import { ReactNode } from "react";
import { useChat } from "./useChat";
import { LocaleProvider } from "@/app/lib/i18n/LocaleProvider";


const wrapper = ({ children }: { children: ReactNode }) => (
  <LocaleProvider initialLocale="en" hasCookie>
    <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>{children}</SWRConfig>
  </LocaleProvider>
);

const viWrapper = ({ children }: { children: ReactNode }) => (
  <LocaleProvider initialLocale="vi" hasCookie>
    <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>{children}</SWRConfig>
  </LocaleProvider>
);


describe("useChat", () => {
  test("loads existing messages via SWR", async () => {
    server.use(
      http.post("*/api/v1/threads/t1/messages/list", () => HttpResponse.json([
        { id: 1, role: "user", content: "hello", created_at: "2026-05-27T00:00:00Z" },
        { id: 2, role: "assistant", content: "hi", created_at: "2026-05-27T00:00:01Z" },
      ])),
    );

    const { result } = renderHook(() => useChat("t1"), { wrapper });
    expect(result.current.messagesLoading).toBe(true);
    await waitFor(() => expect(result.current.messages.length).toBe(2));
    expect(result.current.messagesLoading).toBe(false);
    expect(result.current.messages[0].content).toBe("hello");
  });

  test("send() optimistically appends user message and streams reply", async () => {
    server.use(
      http.post("*/api/v1/threads/t1/messages/list", () => HttpResponse.json([])),
      http.post("/api/v1/threads/t1/messages", () => streamResponse([
        'data: {"type":"token","text":"reply"}\n\n',
        'data: {"type":"done"}\n\n',
      ])),
    );

    const { result } = renderHook(() => useChat("t1"), { wrapper });
    await waitFor(() => expect(result.current.messages).toEqual([]));

    await act(async () => {
      await result.current.send("hello world");
    });

    expect(result.current.streamingText).toBe("reply");
  });

  test("rejected send rolls back the optimistic message and exposes the reason", async () => {
    server.use(
      http.post("*/api/v1/threads/t1/messages/list", () => HttpResponse.json([])),
      http.post("/api/v1/threads/t1/messages", () => HttpResponse.json(
        { detail: { error: { code: "not_found", message: "project not found" } } },
        { status: 404 },
      )),
    );

    const { result } = renderHook(() => useChat("t1"), { wrapper });
    await waitFor(() => expect(result.current.messages).toEqual([]));
    await act(async () => { await result.current.send("must not linger"); });

    expect(result.current.messages).toEqual([]);
    expect(result.current.error?.message).toBe("project not found");
    expect((result.current.error as { status?: number })?.status).toBe(404);
  });

  test("collects progress SSE events into streamingProgress", async () => {
    server.use(
      http.post("*/api/v1/threads/t1/messages/list", () => HttpResponse.json([])),
      http.post("/api/v1/threads/t1/messages", () => streamResponse([
        'data: {"type":"progress","payload":{"stage":"scout.start","message":"Searching..."}}\n\n',
        'data: {"type":"progress","payload":{"stage":"scout.api_chain","message":"API chain: A → B"}}\n\n',
        'data: {"type":"token","text":"Done."}\n\n',
        'data: {"type":"done"}\n\n',
      ])),
    );

    const { result } = renderHook(() => useChat("t1"), { wrapper });
    await waitFor(() => expect(result.current.messages).toEqual([]));
    await act(async () => { await result.current.send("hello"); });

    expect(result.current.streamingProgress).toHaveLength(2);
    expect(result.current.streamingProgress[0].stage).toBe("scout.start");
    expect(result.current.streamingProgress[1].message).toBe("API chain: A → B");
    // Token streamed as well — progress and tokens coexist.
    expect(result.current.streamingText).toBe("Done.");
  });

  test("surfaces SSE error events via streamingError", async () => {
    // P6: when the backend yields {type: error, message}, the hook must
    // expose it so the UI can show a banner — silent failure was the worst
    // part of the M2 msgpack crash.
    server.use(
      http.post("*/api/v1/threads/t1/messages/list", () => HttpResponse.json([])),
      http.post("/api/v1/threads/t1/messages", () => streamResponse([
        'data: {"type":"token","text":"partial"}\n\n',
        'data: {"type":"error","message":"TypeError: not msgpack serializable"}\n\n',
        'data: {"type":"done"}\n\n',
      ])),
    );

    const { result } = renderHook(() => useChat("t1"), { wrapper });
    await waitFor(() => expect(result.current.messages).toEqual([]));
    await act(async () => { await result.current.send("hi"); });

    expect(result.current.streamingError).toBe(
      "TypeError: not msgpack serializable");
    // The partial token still arrived — error doesn't wipe streamingText.
    expect(result.current.streamingText).toBe("partial");
  });

  test("collects tool_calls SSE event into streamingToolCalls", async () => {
    server.use(
      http.post("*/api/v1/threads/t1/messages/list", () => HttpResponse.json([])),
      http.post("/api/v1/threads/t1/messages", () => streamResponse([
        'data: {"type":"token","text":"Pick a field"}\n\n',
        'data: {"type":"tool_calls","payload":{"widget_type":"card_grid","field_name":"field","title":"Pick","options":[],"columns":3}}\n\n',
        'data: {"type":"done"}\n\n',
      ])),
    );

    const { result } = renderHook(() => useChat("t1"), { wrapper });
    await waitFor(() => expect(result.current.messages).toEqual([]));

    await act(async () => {
      await result.current.send("hello");
    });

    expect(result.current.streamingToolCalls).toMatchObject({
      widget_type: "card_grid",
      field_name: "field",
    });
  });
});


describe("useChat — attachments settle after the optimistic paint", () => {
  test("shows the message with its chip immediately, then sends the real upload id", async () => {
    let posted: { upload_ids?: string[] } = {};
    server.use(
      http.post("*/api/v1/threads/t1/messages/list", () => HttpResponse.json([])),
      http.post("/api/v1/threads/t1/messages", async ({ request }) => {
        posted = await request.json() as { upload_ids?: string[] };
        return streamResponse(['data: {"type":"done"}\n\n']);
      }),
    );

    const { result } = renderHook(() => useChat("t1"), { wrapper });
    await waitFor(() => expect(result.current.messages).toEqual([]));

    // The upload hasn't landed when send is called — the chip has no id yet.
    const chips = [{ upload_id: "", filename: "_Result.docx", size_bytes: 299_000 }];
    await act(async () => {
      await result.current.send("kết quả smartpls", undefined, chips,
        async () => [{ upload_id: "u-real", filename: "_Result.docx", size_bytes: 299_000 }]);
    });

    // The POST waited for the real id rather than sending the empty one.
    expect(posted.upload_ids).toEqual(["u-real"]);
  });

  test("a failed upload takes the optimistic message back instead of sending a fileless one", async () => {
    let called = false;
    server.use(
      http.post("*/api/v1/threads/t1/messages/list", () => HttpResponse.json([])),
      http.post("/api/v1/threads/t1/messages", () => {
        called = true;
        return streamResponse(['data: {"type":"done"}\n\n']);
      }),
    );

    const { result } = renderHook(() => useChat("t1"), { wrapper: viWrapper });
    await waitFor(() => expect(result.current.messages).toEqual([]));

    await act(async () => {
      await result.current.send(
        "đây là file kết quả", undefined,
        [{ upload_id: "", filename: "_Result.docx", size_bytes: 299_000 }],
        async () => { throw new Error("upload_failed"); },
      );
    });

    expect(called).toBe(false);                       // nothing was sent
    expect(result.current.messages).toEqual([]);      // the bubble was rolled back
    expect(result.current.error?.message).toMatch(/tải lên không thành công/);
  });
});
