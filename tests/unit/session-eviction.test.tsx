import type { NimiAppSession } from "@nimiplatform/app-shell"
import { act, cleanup, renderHook, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, expect, it, vi } from "vitest"
import { DictionaryProvider } from "@/hooks/use-dictionary"
import { useSessionManager } from "@/hooks/use-session-manager"
import dictionary from "@/lib/i18n/dictionaries/en.json"
import { bindNimiSession } from "@/lib/nimi/client"
import { createEmptySession, MAX_SESSIONS } from "@/lib/session-storage"

const path = (id: string) => `drawio/sessions/${id}.json`
let unbind: () => void

afterEach(() => {
    cleanup()
    unbind()
    vi.restoreAllMocks()
})

// Keep the actual per-document mutation queue between the hook and the assets.
async function setup() {
    const files = new Map<string, Uint8Array>()
    for (let i = 0; i < MAX_SESSIONS; i++) {
        const id = `D${i}`
        const session = {
            ...createEmptySession(),
            id,
            title: id,
            diagramXml: `<diagram id="${id}"/>`,
            updatedAt: i,
        }
        files.set(path(id), new TextEncoder().encode(JSON.stringify(session)))
    }
    const list = async () => ({
        assets: [...files.keys()].map((relativePath) => ({ relativePath })),
    })
    const write = async ({
        relativePath,
        body,
    }: {
        relativePath: string
        body: Uint8Array
    }) => {
        files.set(relativePath, body)
    }
    const assets = {
        list: vi.fn(list),
        write: vi.fn(write),
        read: vi.fn(async ({ relativePath }: { relativePath: string }) => {
            const bytes = files.get(relativePath)
            if (!bytes) throw new Error(`Missing ${relativePath}`)
            return { body: [bytes] }
        }),
        remove: vi.fn(async (relativePath: string) => ({
            removed: files.delete(relativePath),
        })),
    }
    const scope = {
        signal: new AbortController().signal,
        client: { storage: { assets } },
    }
    unbind = bindNimiSession({
        getSnapshot: () => ({ runtime: { status: "connected", scope } }),
    } as unknown as NimiAppSession)
    const info = vi.spyOn(toast, "info")
    const { result, rerender } = renderHook(
        (id: string | null) => useSessionManager({ initialSessionId: id }),
        {
            initialProps: null as string | null,
            wrapper: ({ children }) => (
                <DictionaryProvider dictionary={dictionary}>
                    {children}
                </DictionaryProvider>
            ),
        },
    )
    await waitFor(() => expect(result.current.isAvailable).toBe(true))
    const create = async () => {
        await act(async () => {
            expect(
                await result.current.saveCurrentSession(
                    { messages: [], xmlSnapshots: [], diagramXml: "<guest/>" },
                    undefined,
                    { createNew: true },
                ),
            ).toBe(true)
        })
        expect(result.current.currentSession?.diagramXml).toBe("<guest/>")
        return result.current.currentSessionId
    }
    const open = (id: string) =>
        act(async () => {
            await result.current.switchSession(id)
        })
    return { assets, result, rerender, create, open, files, list, write, info }
}

it.each(["history", "URL"])(
    "does not open an in-flight deletion from %s",
    async (via) => {
        const { assets, files, result, create, open, rerender, info } =
            await setup()
        const removal = Promise.withResolvers<void>()
        assets.remove.mockImplementationOnce(async (relativePath) => {
            await removal.promise
            return { removed: files.delete(relativePath) }
        })
        const guest = await create()
        expect(assets.remove).toHaveBeenCalledWith(path("D0"))
        assets.read.mockClear()
        if (via === "history") await open("D0")
        else await act(async () => rerender("D0"))
        const during = result.current.getCurrentSessionId()
        const staleReads = assets.read.mock.calls.length
        await act(async () => removal.resolve())

        expect(during).toBe(guest)
        expect(staleReads).toBe(0)
        expect(result.current.currentSessionId).toBe(guest)
        expect(result.current.currentSession?.diagramXml).toBe("<guest/>")
        expect(files.has(path("D0"))).toBe(false)
        expect(files.size).toBe(MAX_SESSIONS)
        expect(info).toHaveBeenCalledOnce()
    },
)

it("does not put a late snapshot of the evicted diagram over a newer selection", async () => {
    const { assets, files, result, create, open } = await setup()
    const removal = Promise.withResolvers<void>()
    assets.remove.mockImplementationOnce(async (relativePath) => {
        await removal.promise
        return { removed: files.delete(relativePath) }
    })
    await create()
    const late = Promise.withResolvers<void>()
    assets.read.mockImplementationOnce(async ({ relativePath }) => {
        const bytes = files.get(relativePath)
        if (!bytes) throw new Error(`Missing ${relativePath}`)
        if (relativePath === path("D0")) await late.promise
        return { body: [bytes] }
    })
    const stale = result.current.switchSession("D0")
    await open("D1")
    await act(async () => removal.resolve())
    await act(async () => {
        late.resolve()
        expect(await stale).toBeNull()
    })
    expect(result.current.currentSessionId).toBe("D1")
    expect(result.current.currentSession?.diagramXml).toBe('<diagram id="D1"/>')
})

it("rechecks the eviction queued behind a rename when the diagram is reopened", async () => {
    const { assets, result, create, open, files, list, write, info } =
        await setup()
    const listing = Promise.withResolvers<void>()
    assets.list
        .mockImplementationOnce(list)
        .mockImplementationOnce(async () => {
            await listing.promise
            return list()
        })
    await create()
    await open("D0")
    const writing = Promise.withResolvers<void>()
    assets.write.mockImplementationOnce(async (input) => {
        await writing.promise
        return write(input)
    })
    const rename = result.current.renameSession("D0", "New title")
    await waitFor(() => expect(assets.write).toHaveBeenCalledTimes(2))
    await open("D1")
    await act(async () => listing.resolve())
    expect(assets.remove).not.toHaveBeenCalled()
    await open("D0")
    await act(async () => {
        writing.resolve()
        await rename
    })
    expect(result.current.currentSessionId).toBe("D0")
    expect(result.current.currentSession?.title).toBe("New title")
    expect(files.has(path("D0"))).toBe(true)
    expect(files.size).toBe(MAX_SESSIONS)
    expect(assets.remove).toHaveBeenCalledExactlyOnceWith(path("D1"))
    expect(info).toHaveBeenCalledOnce()
})

it("allows reopening the diagram after a failed eviction", async () => {
    const { assets, files, result, create, open, info } = await setup()
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    assets.remove.mockRejectedValueOnce(new Error("Storage unavailable"))
    await create()
    expect(warn).toHaveBeenCalledOnce()
    expect(info).not.toHaveBeenCalled()
    await open("D0")
    expect(result.current.currentSessionId).toBe("D0")
    expect(files.has(path("D0"))).toBe(true)
})
