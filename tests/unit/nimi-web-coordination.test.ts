// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forwardNimiCoordination } from "../../lib/nimi/web-coordination"

beforeEach(() => {
    vi.stubEnv("NIMI_DEV_REALM", "local")
})

afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
})

it("accepts Next's normalized URL only with the exact configured Host", async () => {
    vi.stubEnv("NIMI_DRAWIO_CARRIER", "web")
    const upstream = vi.fn(
        async () => new Response("missing source", { status: 404 }),
    )
    vi.stubGlobal("fetch", upstream)
    const request = new Request(
        "https://localhost:4479/api/runtime-access/context",
        {
            headers: {
                host: "127.0.0.1:4479",
                origin: "https://127.0.0.1:4479",
            },
        },
    )
    expect((await forwardNimiCoordination(request)).status).toBe(404)
    expect(upstream).toHaveBeenCalledTimes(1)
    const foreignHost = new Request(request, {
        headers: { host: "example.test", origin: "https://127.0.0.1:4479" },
    })
    expect((await forwardNimiCoordination(foreignHost)).status).toBe(403)
    expect(upstream).toHaveBeenCalledTimes(1)
})

it("forwards only same-origin coordination and strips browser cookies", async () => {
    vi.stubEnv("NIMI_DRAWIO_CARRIER", "web")
    const upstream = vi.fn(
        async () =>
            new Response("source-not-admitted", {
                status: 403,
                headers: {
                    "set-cookie": "test=private",
                    "content-type": "text/plain",
                },
            }),
    )
    vi.stubGlobal("fetch", upstream)
    const response = await forwardNimiCoordination(
        new Request("https://127.0.0.1:4479/api/runtime-access/context", {
            headers: {
                host: "127.0.0.1:4479",
                origin: "https://127.0.0.1:4479",
                cookie: "test=private",
                authorization: "Bearer test-only",
            },
        }),
    )
    expect(response.status).toBe(403)
    expect(response.headers.get("set-cookie")).toBeNull()
    expect(await response.text()).toBe("source-not-admitted")
    const [url, options] = upstream.mock.calls[0] as unknown as [
        URL,
        RequestInit,
    ]
    expect(url.origin).toBe("http://127.0.0.1:3002")
    expect(new Headers(options.headers).get("cookie")).toBeNull()
    expect(new Headers(options.headers).get("authorization")).toBe(
        "Bearer test-only",
    )
    expect(options.redirect).toBe("manual")
})

it("does not forward foreign origins, private RPC paths, or native-carrier requests", async () => {
    vi.stubEnv("NIMI_DRAWIO_CARRIER", "web")
    const upstream = vi.fn()
    vi.stubGlobal("fetch", upstream)
    expect(
        (
            await forwardNimiCoordination(
                new Request("https://127.0.0.1:4479/api/runtime-access/token", {
                    method: "POST",
                    headers: {
                        host: "127.0.0.1:4479",
                        origin: "https://example.test",
                    },
                }),
            )
        ).status,
    ).toBe(403)
    expect(
        (
            await forwardNimiCoordination(
                new Request("https://127.0.0.1:4479/api/runtime/private", {
                    headers: { host: "127.0.0.1:4479" },
                }),
            )
        ).status,
    ).toBe(404)
    vi.stubEnv("NIMI_DRAWIO_CARRIER", "desktop")
    expect(
        (
            await forwardNimiCoordination(
                new Request(
                    "https://127.0.0.1:4479/api/runtime-access/context",
                ),
            )
        ).status,
    ).toBe(404)
    expect(upstream).not.toHaveBeenCalled()
})

it("rejects upstream redirects without following them", async () => {
    vi.stubEnv("NIMI_DRAWIO_CARRIER", "web")
    vi.stubGlobal(
        "fetch",
        vi.fn(
            async () =>
                new Response(null, {
                    status: 302,
                    headers: { location: "https://example.test" },
                }),
        ),
    )
    const result = await forwardNimiCoordination(
        new Request("https://127.0.0.1:4479/api/runtime-access/context", {
            headers: { host: "127.0.0.1:4479" },
        }),
    )
    expect(result.status).toBe(502)
})
