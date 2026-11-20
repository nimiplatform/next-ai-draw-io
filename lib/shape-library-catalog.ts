/**
 * Browser-and-Node-safe shape library catalog for get_shape_library.
 * Loads documentation lazily from lib/shape-library-data.ts without node:fs,
 * so Desktop, dev Web, Android, and static Hosted Web all work identically.
 */

export const SHAPE_LIBRARY_GROUPS: Record<string, string[]> = {
    Cloud: [
        "aws4",
        "azure2",
        "gcp2",
        "alibaba_cloud",
        "openstack",
        "salesforce",
    ],
    Networking: ["cisco19", "network", "kubernetes", "vvd", "rack"],
    Business: ["bpmn", "lean_mapping"],
    General: ["flowchart", "basic", "arrows2", "infographic", "sitemap"],
    "UI/Mockups": ["android", "material_design"],
    Enterprise: ["citrix", "sap", "mscae", "atlassian"],
    Engineering: ["fluidpower", "electrical", "pid", "cabinets", "floorplan"],
    Icons: ["webicons"],
}

export const SHAPE_LIBRARY_LIST = Object.entries(SHAPE_LIBRARY_GROUPS)
    .map(([group, names]) => `- ${group}: ${names.join(", ")}`)
    .join("\n")

const LIBRARIES = new Set(Object.values(SHAPE_LIBRARY_GROUPS).flat())

export async function loadShapeLibraryDoc(
    name: string,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
    const library = name.trim().toLowerCase()
    if (!LIBRARIES.has(library)) {
        return {
            ok: false,
            error: `Library "${name}" not found. Available: ${Array.from(LIBRARIES).join(", ")}`,
        }
    }
    const { SHAPE_LIBRARY_DOCS } = await import("./shape-library-data")
    const text = SHAPE_LIBRARY_DOCS[library]
    if (!text) {
        return {
            ok: false,
            error: `Library "${library}" is missing from this installation.`,
        }
    }
    return { ok: true, text }
}
