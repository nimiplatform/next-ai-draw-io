import { currentNimiSessionSignal, getNimiClient, toSdkInput } from "./client"

export type DocumentCollection = "sessions" | "templates" | "preferences"

// The catalog can still return the old bytes until an issued remove settles.
const removing = new WeakMap<AbortSignal, Set<string>>()

function documentPath(collection: DocumentCollection, id: string): string {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(id))
        throw new Error("Invalid document ID.")
    return `drawio/${collection}/${id}.json`
}

async function listPaths(
    collection: DocumentCollection,
    signal: AbortSignal,
    client: ReturnType<typeof getNimiClient>,
) {
    const paths: string[] = []
    let cursor: string | undefined
    do {
        signal.throwIfAborted()
        const page = await client.storage.assets.list(
            toSdkInput({
                prefix: `drawio/${collection}/`,
                pageSize: 100,
                ...(cursor ? { cursor } : {}),
            }),
        )
        signal.throwIfAborted()
        paths.push(
            ...page.assets
                .filter((asset) => asset.relativePath.endsWith(".json"))
                .map((asset) => asset.relativePath),
        )
        cursor = page.nextCursor || undefined
    } while (cursor)
    return paths
}

async function readPath<T>(
    relativePath: string,
    signal: AbortSignal,
    client: ReturnType<typeof getNimiClient>,
): Promise<T> {
    signal.throwIfAborted()
    const result = await client.storage.assets.read(
        toSdkInput({ relativePath }),
    )
    const decoder = new TextDecoder()
    let content = ""
    for await (const bytes of result.body) {
        signal.throwIfAborted()
        content += decoder.decode(bytes, { stream: true })
    }
    signal.throwIfAborted()
    return JSON.parse(content + decoder.decode()) as T
}

export async function listDocuments<T>(
    collection: DocumentCollection,
): Promise<T[]> {
    const signal = currentNimiSessionSignal()
    const client = getNimiClient()
    const paths = await listPaths(collection, signal, client)
    const documents: T[] = []
    for (const path of paths) {
        if (removing.get(signal)?.has(path)) continue
        documents.push(await readPath<T>(path, signal, client))
    }
    return documents
}

export async function readDocument<T>(
    collection: DocumentCollection,
    id: string,
): Promise<T | null> {
    const signal = currentNimiSessionSignal()
    const client = getNimiClient()
    const path = documentPath(collection, id)
    if (removing.get(signal)?.has(path)) return null
    // Missing documents are established by the catalog, never by swallowing an access error.
    const paths = await listPaths(collection, signal, client)
    return paths.includes(path) ? readPath<T>(path, signal, client) : null
}

// Serialize mutations to the same document within one protected session.
// This preserves autosave/new-chat write order without sharing work across accounts.
const mutationQueues = new WeakMap<AbortSignal, Map<string, Promise<void>>>()
function mutateDocument(
    path: string,
    signal: AbortSignal,
    action: () => Promise<void>,
): Promise<void> {
    let queue = mutationQueues.get(signal)
    if (!queue) {
        queue = new Map()
        mutationQueues.set(signal, queue)
    }
    const previous = queue.get(path) || Promise.resolve()
    const result = previous.then(async () => {
        signal.throwIfAborted()
        await action()
        signal.throwIfAborted()
    })
    const tail = result.then(
        () => undefined,
        () => undefined,
    )
    queue.set(path, tail)
    void tail.then(() => {
        if (queue?.get(path) === tail) queue.delete(path)
    })
    return result
}

export async function writeDocument<T>(
    collection: DocumentCollection,
    id: string,
    value: T,
): Promise<void> {
    const signal = currentNimiSessionSignal()
    const client = getNimiClient()
    signal.throwIfAborted()
    const relativePath = documentPath(collection, id)
    const bytes = new TextEncoder().encode(JSON.stringify(value))
    return mutateDocument(relativePath, signal, async () => {
        await client.storage.assets.write(
            toSdkInput({
                relativePath,
                body: bytes,
                mediaType: "application/json",
                overwrite: true,
            }),
        )
    })
}

export async function removeDocument(
    collection: DocumentCollection,
    id: string,
    canRemove?: () => boolean,
): Promise<boolean> {
    const signal = currentNimiSessionSignal()
    const client = getNimiClient()
    signal.throwIfAborted()
    const relativePath = documentPath(collection, id)
    // A queued rename can change the oldest document. Let the caller select
    // again after that mutation using the current order and count.
    const pending = mutationQueues.get(signal)?.get(relativePath)
    if (canRemove && pending) {
        await pending
        return false
    }
    let removed = false
    await mutateDocument(relativePath, signal, async () => {
        if (canRemove && !canRemove()) return
        const paths = removing.get(signal) ?? new Set<string>()
        removing.set(signal, paths)
        paths.add(relativePath)
        try {
            removed = (await client.storage.assets.remove(relativePath)).removed
        } finally {
            paths.delete(relativePath)
        }
    })
    return removed
}
