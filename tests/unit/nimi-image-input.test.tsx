import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { ImageInputNotice } from "../../components/chat/image-input-notice"
import { drawingChatError } from "../../lib/nimi/diagram-response"

const { shell, scope } = vi.hoisted(() => ({
    shell: new EventTarget(),
    scope: {
        signal: new AbortController().signal,
        client: { aiConfig: { get: vi.fn() } },
    },
}))

vi.mock("@nimiplatform/app-shell", () => ({ getNimiShell: () => shell }))
vi.mock("@/lib/nimi/client", () => ({
    availableNimiScope: () => scope,
    subscribeNimiScope: () => () => {},
    toSdkInput: (value: unknown) => value,
}))
vi.mock("@/hooks/use-dictionary", async () => {
    const dictionary = (await import("../../lib/i18n/dictionaries/en.json"))
        .default
    return { useDictionary: () => dictionary }
})

afterEach(cleanup)

it("updates the image warning after a model change without removing attachments", async () => {
    const config = (acceptedAttachmentMimes: string[]) => ({
        effectiveSelections: [
            {
                capabilityContract: "text.generate",
                state: "ready",
                capabilityProfile: {
                    detail: {
                        oneofKind: "text",
                        text: { acceptedAttachmentMimes },
                    },
                },
            },
        ],
    })
    scope.client.aiConfig.get
        .mockResolvedValueOnce(config(["image/png"]))
        .mockResolvedValueOnce(config(["image/jpeg"]))
    const files = [
        new File(["photo"], "plan.jpg", { type: "image/jpeg" }),
        new File(["text"], "notes.txt", { type: "text/plain" }),
    ]
    render(<ImageInputNotice files={files} />)
    const notice = await screen.findByRole("status")
    expect(notice.textContent).toContain("plan.jpg")
    expect(notice.textContent).not.toContain("notes.txt")
    expect(scope.client.aiConfig.get).toHaveBeenCalledWith({ slotId: "main" })
    await act(async () => {
        shell.dispatchEvent(new Event("nimi:slot-change"))
    })
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull())
    expect(scope.client.aiConfig.get).toHaveBeenCalledTimes(2)
    expect(files).toHaveLength(2)
})

it("does not report a model failure for an unrelated network error", () => {
    const missing = Object.assign(new Error("no selection"), {
        reasonCode: "ai-config-not-found",
    })
    expect(drawingChatError(missing)).toMatchObject({
        type: "model-configuration",
    })
    expect(drawingChatError(new Error("offline"))).toEqual({ error: "offline" })
})
