import { Suspense } from "react"
import { Workspace } from "@/components/workspace/workspace"

export default function HostedRootPage() {
    return (
        <main>
            <Suspense fallback={<div className="fixed inset-0 bg-canvas" />}>
                <Workspace />
            </Suspense>
        </main>
    )
}
