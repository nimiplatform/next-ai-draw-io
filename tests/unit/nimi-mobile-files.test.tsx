import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { RemoteDrawingWorkspace } from "../../components/nimi-remote-workspace"

const state = vi.hoisted(() => ({ snapshot: {} as any }))
const mockSession = {
    getSnapshot: () => state.snapshot,
    subscribe: () => () => {},
} as any
vi.mock("next/navigation", () => ({
    usePathname: () => "/en",
    useSearchParams: () => new URLSearchParams(),
}))
vi.mock("@/contexts/diagram-context", () => ({
    DiagramProvider: ({ children }: any) => children,
}))
afterEach(cleanup)

function inputIn(frame: HTMLIFrameElement) {
    const doc = frame.contentDocument
    const child = frame.contentWindow
    if (!doc || !child) throw new Error("Missing test frame")
    doc.open()
    doc.write("<html><body></body></html>")
    doc.close()
    const input = doc.createElement("input")
    input.type = "file"
    doc.body.append(input)
    Object.defineProperty(input, "files", { writable: true, value: null })
    Object.assign(child, {
        DataTransfer: class {
            files: File[] = []
            items = { add: (file: File) => this.files.push(file) }
        },
    })
    return input
}

function workspaceFor(frame: HTMLIFrameElement) {
    const child = frame.contentWindow
    const bind = window.nimiDrawingDocument
    if (!child || !bind) throw new Error("Missing workspace binding")
    return bind(child)
}

it("keeps OS-selected bytes across scope replacement but requires a fresh matching action and explicit Use", () => {
    const identity = {
        status: "signed-in",
        viewKey: "one",
        signal: new AbortController().signal,
    }
    const oldScope = {
        viewKey: "old",
        signal: new AbortController().signal,
        client: {},
    }
    const oldController = new AbortController()
    oldScope.signal = oldController.signal
    state.snapshot = {
        identity,
        view: { viewKey: "old", scope: oldScope },
        revoked: false,
    }
    const view = render(
        <RemoteDrawingWorkspace
            session={mockSession}
            snapshot={state.snapshot}
            android
            language="en"
        />,
    )
    const frame = screen.getByTitle("Drawing workspace") as HTMLIFrameElement
    const oldInput = inputIn(frame)
    const oldChange = vi.fn()
    oldInput.addEventListener("change", oldChange)
    workspaceFor(frame).chooseFiles(oldInput, "attachments")
    const chooser = view.container.querySelector('input[type="file"]')
    if (!chooser) throw new Error("Missing system picker input")
    oldController.abort()
    state.snapshot = { identity, view: null, revoked: false }
    view.rerender(
        <RemoteDrawingWorkspace
            session={mockSession}
            snapshot={state.snapshot}
            android
            language="en"
        />,
    )
    const file = new File(["selected source"], "source.txt", {
        type: "text/plain",
    })
    fireEvent.change(chooser, { target: { files: [file] } })
    expect(
        (
            screen.getByRole("button", {
                name: "Use selected files",
            }) as HTMLButtonElement
        ).disabled,
    ).toBe(true)
    expect(oldChange).not.toHaveBeenCalled()
    state.snapshot = {
        identity,
        revoked: false,
        view: {
            viewKey: "new",
            scope: {
                viewKey: "new",
                signal: new AbortController().signal,
                client: {},
            },
        },
    }
    view.rerender(
        <RemoteDrawingWorkspace
            session={mockSession}
            snapshot={state.snapshot}
            android
            language="en"
        />,
    )
    const currentFrame = screen.getByTitle(
        "Drawing workspace",
    ) as HTMLIFrameElement
    const currentInput = inputIn(currentFrame)
    const changed = vi.fn()
    currentInput.addEventListener("change", changed)
    const current = workspaceFor(currentFrame)
    current.chooseFiles(currentInput, "templates")
    view.rerender(
        <RemoteDrawingWorkspace
            session={mockSession}
            snapshot={state.snapshot}
            android
            language="en"
        />,
    )
    expect(
        (
            screen.getByRole("button", {
                name: "Use selected files",
            }) as HTMLButtonElement
        ).disabled,
    ).toBe(true)
    current.chooseFiles(currentInput, "attachments")
    view.rerender(
        <RemoteDrawingWorkspace
            session={mockSession}
            snapshot={state.snapshot}
            android
            language="en"
        />,
    )
    fireEvent.click(screen.getByRole("button", { name: "Use selected files" }))
    expect(changed).toHaveBeenCalledTimes(1)
    expect(currentInput.files?.[0]).toBe(file)
    expect(oldChange).not.toHaveBeenCalled()
})
