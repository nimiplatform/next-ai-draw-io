// @vitest-environment node
import { expect, it, vi } from "vitest"

vi.mock("electron", async () => {
    const { EventEmitter } = await import("node:events")
    return {
        app: {},
        screen: {
            getPrimaryDisplay: () => ({
                workAreaSize: { width: 1600, height: 1000 },
            }),
        },
        shell: { openExternal: vi.fn() },
        BrowserWindow: class extends EventEmitter {
            destroyed = false
            shown = 0
            title = ""
            webContents = Object.assign(new EventEmitter(), {
                setWindowOpenHandler: vi.fn(),
            })
            loadURL = vi.fn()
            isDestroyed() {
                return this.destroyed
            }
            show() {
                this.shown += 1
            }
            setTitle(title: string) {
                this.title = title
            }
        },
    }
})
vi.mock("@nimiplatform/kit/shell/electron/main", () => ({
    isAllowedElectronRendererUrl: vi.fn(() => true),
}))

import { createWindow, getMainWindow } from "../../electron/main/window-manager"

it("does not let late events from a retired window clear or modify its replacement", () => {
    const old = createWindow("http://127.0.0.1:6002", ["http://127.0.0.1:6002"])
    const current = createWindow("http://127.0.0.1:6002", [
        "http://127.0.0.1:6002",
    ])
    Object.assign(old, { destroyed: true })
    old.emit("closed")
    old.emit("ready-to-show")
    old.webContents.emit(
        "page-title-updated",
        { preventDefault: vi.fn() },
        "Old private title",
    )
    expect(getMainWindow()).toBe(current)
    expect((old as unknown as { shown: number }).shown).toBe(0)
    expect((current as unknown as { title: string }).title).toBe("")
    current.emit("ready-to-show")
    expect((current as unknown as { shown: number }).shown).toBe(1)
    current.emit("closed")
    expect(getMainWindow()).toBeNull()
})
