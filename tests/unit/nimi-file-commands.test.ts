// @vitest-environment node
import { join, resolve } from "node:path"
import { expect, it, vi } from "vitest"
import { createAppFileCommands } from "../../electron/main/nimi-file-commands"

const picker = vi.hoisted(() => vi.fn())
const write = vi.hoisted(() => vi.fn())

vi.mock("node:fs/promises", () => ({ writeFile: write }))
vi.mock("electron", () => {
    const windows = [1, 2].map((id) => ({ webContents: { id } }))
    return {
        app: { getPath: (name: string) => resolve(name) },
        BrowserWindow: { getAllWindows: () => windows },
        dialog: { showSaveDialog: picker },
    }
})

it("reuses only the current editor's last successful export folder", async () => {
    const commands = createAppFileCommands()
    const save = (id: number) =>
        commands["drawio.file.save"]({
            command: "drawio.file.save",
            event: { sender: { id } },
            payload: {
                filename: "map.drawio",
                content: "<mxfile/>",
                encoding: "utf8",
            },
            appId: "test",
            runtimeEndpoint: "",
        })

    const directory = resolve("diagrams")
    picker
        .mockResolvedValueOnce({ filePath: join(directory, "first.drawio") })
        .mockResolvedValueOnce({ filePath: resolve("other", "failed.drawio") })
        .mockResolvedValue({ canceled: true })
    await save(1)
    write.mockRejectedValueOnce(new Error("disk full"))
    await expect(save(1)).rejects.toThrow("disk full")
    await expect(save(1)).resolves.toEqual({ saved: false })
    await save(2)
    const initial = resolve("downloads", "map.drawio")
    const next = join(directory, "map.drawio")
    expect(picker.mock.calls.map(([, options]) => options.defaultPath)).toEqual(
        [initial, next, next, initial],
    )
    expect(write).toHaveBeenCalledTimes(2)
})
