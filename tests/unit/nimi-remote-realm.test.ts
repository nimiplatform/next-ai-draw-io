// @vitest-environment node
import vm from "node:vm"
import { createNimiLocalAppAIConsumptionClient } from "@nimiplatform/sdk/app"
import { build } from "esbuild"
import { beforeAll, expect, it } from "vitest"

let source: string
beforeAll(async () => {
    const output = await build({
        stdin: {
            contents: `export * from './lib/nimi/client'; export { createNimiLocalAppVercelLanguageModel } from '@nimiplatform/sdk-adapter-vercel-ai';`,
            resolveDir: process.cwd(),
        },
        bundle: true,
        write: false,
        format: "cjs",
        platform: "browser",
        target: "es2022",
        logLevel: "silent",
    })
    source = output.outputFiles[0].text
})

function childRealm(scope: unknown) {
    const context = vm.createContext({
        module: { exports: {} },
        console,
        TextEncoder,
        TextDecoder,
        AbortController,
        AbortSignal,
        ReadableStream,
        TransformStream,
        Blob,
        URL,
        atob,
        btoa,
        setTimeout,
        clearTimeout,
        scope,
        parentClone: structuredClone,
    })
    // Model the browser's destination-realm JSON clone for these JSON outputs.
    // Binary uploads use the actual parent structuredClone and installed SDK.
    vm.runInContext(
        "globalThis.structuredClone = (value) => JSON.parse(JSON.stringify(value))",
        context,
    )
    vm.runInContext(source, context)
    vm.runInContext(
        "var app = module.exports; app.bindNimiDocument(() => scope, 'identity-one', parentClone)",
        context,
    )
    return context
}

it("converts cross-document requests through the installed Vercel adapter and SDK validators", async () => {
    const calls: unknown[] = []
    const uploads: unknown[] = []
    const ai = createNimiLocalAppAIConsumptionClient({
        text: {},
        scenarioJobs: {},
        voiceAssets: {},
        scenario: {
            execute: async (spec: unknown) => {
                calls.push(spec)
                return {
                    traceId: "boundary-test",
                    output: {
                        type: "text-generate",
                        items: [{ type: "text", text: "contract fixture" }],
                        finishReason: "stop",
                    },
                }
            },
        },
        artifacts: {
            uploadStream: async (
                mimeType: string,
                chunks: AsyncIterable<Uint8Array>,
                signal: AbortSignal,
            ) => {
                const buffers: Uint8Array[] = []
                for await (const chunk of chunks) buffers.push(chunk)
                const bytes = Buffer.concat(buffers)
                uploads.push({ bytes, mimeType, signal })
                return {
                    artifactId: "fixture-image",
                    sizeBytes: bytes.length,
                    mimeType,
                }
            },
        },
    } as never)
    const controller = new AbortController()
    const child = childRealm({
        client: { ai },
        signal: controller.signal,
        viewKey: "scope-one",
    })
    const foreignSpec = vm.runInContext(
        "({type:'text-generate',messages:[{role:'user',text:'Draw'}]})",
        child,
    )
    await expect(ai.scenario.execute(foreignSpec)).rejects.toThrow()
    expect(calls).toHaveLength(0)
    const result = await vm.runInContext(
        `
        var model = app.createNimiLocalAppVercelLanguageModel({ai:app.drawingAI(scope),slotId:'main',executionMode:'sync'});
        model.doGenerate({prompt:[{role:'user',content:[{type:'text',text:'Draw'},{type:'file',mediaType:'image/png',data:{type:'data',data:new Uint8Array([137,80,78,71,13,10,26,10])}}]}]})
    `,
        child,
    )
    expect(calls).toHaveLength(1)
    expect(uploads).toEqual([
        {
            bytes: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
            mimeType: "image/png",
            signal: expect.any(AbortSignal),
        },
    ])
    expect(result.content).toEqual(
        expect.arrayContaining([
            expect.objectContaining({ type: "text", text: "contract fixture" }),
        ]),
    )
    controller.abort(new Error("old scope ended"))
    await expect(
        vm.runInContext(
            "model.doGenerate({prompt:[{role:'user',content:[{type:'text',text:'late'}]}]})",
            child,
        ),
    ).rejects.toThrow("old scope ended")
    expect(calls).toHaveLength(1)
    expect(() =>
        vm.runInContext(
            "app.bindNimiDocument(()=>({...scope,signal:new AbortController().signal,viewKey:'two'}),'identity-two',parentClone)",
            child,
        ),
    ).toThrow("cannot change")
})
