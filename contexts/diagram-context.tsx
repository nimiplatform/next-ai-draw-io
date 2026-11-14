"use client"

import type React from "react"
import { createContext, useContext, useRef, useState } from "react"
import type { DrawIoEmbedRef, EventExport } from "react-drawio"
import { toast } from "sonner"
import type { ExportFormat } from "@/components/save-dialog"
import { useDictionary } from "@/hooks/use-dictionary"
import { expandDrawingDocument } from "@/lib/drawio-document"
import { saveExport } from "@/lib/nimi/files"
import {
    readDrawingDraft,
    writeDrawingDraft,
} from "@/lib/nimi/remote-workspace"
import {
    extractDiagramXML,
    hasDiagramCells,
    isRealDiagram,
    validateAndFixXml,
} from "../lib/utils"

interface DiagramContextType {
    chartXML: string
    latestSvg: string
    diagramHistory: { svg: string; xml: string }[]
    setDiagramHistory: (history: { svg: string; xml: string }[]) => void
    loadDiagram: (chart: string, skipValidation?: boolean) => string | null
    handleExport: () => void
    handleExportWithoutHistory: () => void
    resolverRef: React.MutableRefObject<((value: string) => void) | null>
    drawioRef: React.MutableRefObject<DrawIoEmbedRef | null>
    persistDiagramRef: React.MutableRefObject<
        ((xml: string) => Promise<void>) | null
    >
    handleDiagramExport: (data: EventExport) => void
    handleDiagramAutoSave: (data: { xml?: string }) => void
    clearDiagram: () => void
    saveDiagramToFile: (
        filename: string,
        format: ExportFormat,
        _sessionId?: string,
        successMessage?: string,
    ) => void
    getThumbnailSvg: () => Promise<string | null>
    captureValidationPng: () => Promise<string | null>
    isDrawioReady: boolean
    onDrawioLoad: () => void
    resetDrawioReady: () => void
    showSaveDialog: boolean
    setShowSaveDialog: (show: boolean) => void
}

const DiagramContext = createContext<DiagramContextType | undefined>(undefined)

export function DiagramProvider({ children }: { children: React.ReactNode }) {
    const dict = useDictionary()
    const [chartXML, setChartXML] = useState<string>(
        () => readDrawingDraft<string>("diagram") || "",
    )
    const [latestSvg, setLatestSvg] = useState<string>("")
    const [diagramHistory, setDiagramHistory] = useState<
        { svg: string; xml: string }[]
    >([])
    const [isDrawioReady, setIsDrawioReady] = useState(false)
    const [showSaveDialog, setShowSaveDialog] = useState(false)
    const hasCalledOnLoadRef = useRef(false)
    const drawioRef = useRef<DrawIoEmbedRef | null>(null)
    const resolverRef = useRef<((value: string) => void) | null>(null)
    // Resolver for PNG export (used for VLM validation)
    const pngResolverRef = useRef<((value: string) => void) | null>(null)
    // Track if we're expecting an export for history (user-initiated)
    const expectHistoryExportRef = useRef<boolean>(false)
    // Track latest chartXML for restoration after remount
    const chartXMLRef = useRef<string>(chartXML)
    const thumbnailResolverRef = useRef<((svg: string) => void) | null>(null)
    const persistDiagramRef = useRef<((xml: string) => Promise<void>) | null>(
        null,
    )
    const fileExportSequence = useRef(0)
    const updateDrawingXml = (xml: string) => {
        chartXMLRef.current = xml
        writeDrawingDraft("diagram", xml)
        setChartXML(xml)
    }

    const onDrawioLoad = () => {
        // Only set ready state once to prevent infinite loops
        if (hasCalledOnLoadRef.current) return
        hasCalledOnLoadRef.current = true
        setIsDrawioReady(true)
        // Restore diagram after remount (e.g., theme/UI change)
        if (drawioRef.current && isRealDiagram(chartXMLRef.current)) {
            drawioRef.current.load({ xml: chartXMLRef.current, autosave: true })
        }
    }

    const resetDrawioReady = () => {
        hasCalledOnLoadRef.current = false
        setIsDrawioReady(false)
    }

    // Track if we're expecting an export for file save (stores raw export data)
    const saveResolverRef = useRef<{
        requestId: string
        started: boolean
        resolver: (data: string, fullDiagramXML: string) => Promise<void>
    } | null>(null)

    const handleExport = () => {
        if (drawioRef.current) {
            // Mark that this export should be saved to history
            expectHistoryExportRef.current = true
            drawioRef.current.exportDiagram({
                format: "xmlsvg",
            })
        }
    }

    const handleExportWithoutHistory = () => {
        if (drawioRef.current) {
            // Export without saving to history (for edit_diagram fetching current state)
            drawioRef.current.exportDiagram({
                format: "xmlsvg",
            })
        }
    }

    // Get current diagram as SVG for thumbnail (used by session storage)
    const getThumbnailSvg = async (): Promise<string | null> => {
        if (!drawioRef.current) return null
        // Don't export if diagram is empty
        if (!isRealDiagram(chartXMLRef.current)) return null

        try {
            const svgData = await Promise.race([
                new Promise<string>((resolve) => {
                    thumbnailResolverRef.current = resolve
                    drawioRef.current?.exportDiagram({ format: "xmlsvg" })
                }),
                new Promise<string>((_, reject) =>
                    setTimeout(() => reject(new Error("Export timeout")), 3000),
                ),
            ])

            // Update latestSvg so it's available for future saves
            if (svgData?.startsWith("data:image/svg+xml")) {
                setLatestSvg(svgData)
                return svgData
            }
            return null
        } catch {
            // Timeout is expected occasionally - don't log as error
            return null
        } finally {
            thumbnailResolverRef.current = null
        }
    }

    // Capture current diagram as PNG for VLM validation
    const captureValidationPng = async (): Promise<string | null> => {
        if (!drawioRef.current) return null
        // Don't export if diagram is empty
        if (!isRealDiagram(chartXMLRef.current)) return null

        try {
            const pngData = await Promise.race([
                new Promise<string>((resolve) => {
                    pngResolverRef.current = resolve
                    drawioRef.current?.exportDiagram({ format: "png" })
                }),
                new Promise<string>((_, reject) =>
                    setTimeout(
                        () => reject(new Error("PNG export timeout")),
                        5000,
                    ),
                ),
            ])

            // PNG data should be a base64 data URL
            if (pngData?.startsWith("data:image/png")) {
                return pngData
            }
            return null
        } catch {
            // Timeout is expected occasionally - don't log as error
            return null
        }
    }

    const loadDiagram = (
        chart: string,
        skipValidation?: boolean,
    ): string | null => {
        let xmlToLoad = chart

        // Validate XML structure before loading (unless skipped for internal use)
        if (!skipValidation) {
            const validation = validateAndFixXml(chart)
            if (!validation.valid) {
                console.warn(
                    "[loadDiagram] Validation error:",
                    validation.error,
                )
                return validation.error
            }
            // Use fixed XML if auto-fix was applied
            if (validation.fixed) {
                console.log(
                    "[loadDiagram] Auto-fixed XML issues:",
                    validation.fixes,
                )
                xmlToLoad = validation.fixed
            }
        }

        // Keep chartXML in sync even when diagrams are injected (e.g., display_diagram tool)
        updateDrawingXml(xmlToLoad)

        if (drawioRef.current) {
            drawioRef.current.load({
                xml: xmlToLoad,
                autosave: true,
            })
        }

        return null
    }

    const handleDiagramExport = (data: EventExport) => {
        const pending = saveResolverRef.current
        if (pending && data.message?.message === pending.requestId) {
            if (!pending.started) {
                pending.started = true
                void pending.resolver(data.data, data.xml).finally(() => {
                    if (saveResolverRef.current === pending)
                        saveResolverRef.current = null
                })
            }
            return
        }
        if (
            thumbnailResolverRef.current &&
            data.data?.startsWith("data:image/svg+xml")
        ) {
            thumbnailResolverRef.current(data.data)
            thumbnailResolverRef.current = null
        }
        // Handle PNG export for VLM validation
        if (pngResolverRef.current && data.data?.startsWith("data:image/png")) {
            pngResolverRef.current(data.data)
            pngResolverRef.current = null
            return
        }

        // Don't write chartXML here: exports don't change the diagram, and
        // data.xml from xmlsvg exports has compressed <diagram> payloads that
        // would break edit_diagram/display_diagram. Autosave keeps chartXML
        // up to date with the full uncompressed multi-page document (#879).
        const extractedXML = extractDiagramXML(data.data)
        setLatestSvg(data.data)

        // Only add to history if this was a user-initiated export
        // Limit to 20 entries to prevent memory leaks during long sessions
        const MAX_HISTORY_SIZE = 20
        if (expectHistoryExportRef.current && hasDiagramCells(extractedXML)) {
            setDiagramHistory((prev) => {
                const newHistory = [
                    ...prev,
                    {
                        svg: data.data,
                        xml: extractedXML,
                    },
                ]
                // Keep only the last MAX_HISTORY_SIZE entries (circular buffer)
                return newHistory.slice(-MAX_HISTORY_SIZE)
            })
        }
        expectHistoryExportRef.current = false

        if (resolverRef.current) {
            resolverRef.current(extractedXML)
            resolverRef.current = null
        }
    }

    const handleDiagramAutoSave = (data: { xml?: string }) => {
        if (!data?.xml) return
        // Don't overwrite a pending restore - if we have a real diagram in state
        // but DrawIO isn't ready yet, it means we're waiting to restore
        if (!isDrawioReady && isRealDiagram(chartXML)) {
            return
        }
        updateDrawingXml(data.xml)
    }

    const clearDiagram = () => {
        const emptyDiagram = `<mxfile><diagram name="Page-1" id="page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel></diagram></mxfile>`
        // Skip validation for trusted internal template (loadDiagram also sets chartXML)
        loadDiagram(emptyDiagram, true)
        setLatestSvg("")
        setDiagramHistory([])
    }

    const saveDiagramToFile = (
        filename: string,
        format: ExportFormat,
        _sessionId?: string,
        successMessage?: string,
    ) => {
        if (!drawioRef.current) {
            console.warn("Draw.io editor not ready")
            return
        }
        const persist = persistDiagramRef.current
        if (!persist || saveResolverRef.current) {
            toast.error(
                "Wait for the conversation or current export to finish before saving.",
            )
            return
        }

        // Map format to draw.io export format
        const drawioFormat =
            format === "drawio" || format === "xmlsvg" ? "xmlsvg" : format
        const requestId = `drawing-save-${++fileExportSequence.current}`

        // Set up the resolver before triggering export
        saveResolverRef.current = {
            requestId,
            started: false,
            resolver: async (exportData: string, fullDiagramXML: string) => {
                try {
                    if (!fullDiagramXML?.trim())
                        throw new Error(
                            "The editor did not include the complete drawing in this export.",
                        )
                    const snapshot = expandDrawingDocument(fullDiagramXML)
                    // File picking may end this Runtime scope. Persist this exact
                    // complete snapshot before opening any OS destination.
                    await persist(snapshot)
                    updateDrawingXml(snapshot)
                    let fileContent: string | Blob
                    let extension: string

                    if (format === "drawio") {
                        // Prefer the complete document from the export event so all pages are saved.
                        const xml = fullDiagramXML
                        let xmlContent = xml
                        if (!xml.includes("<mxfile")) {
                            xmlContent = `<mxfile><diagram name="Page-1" id="page-1">${xml}</diagram></mxfile>`
                        }
                        fileContent = xmlContent
                        extension = ".drawio"
                    } else if (format === "png") {
                        // PNG data comes as base64 data URL
                        fileContent = exportData
                        extension = ".png"
                    } else if (format === "xmlsvg") {
                        // Editable SVG: pass data URL directly (like PNG)
                        fileContent = exportData
                        extension = ".drawio.svg"
                    } else {
                        // SVG format (view-only)
                        fileContent = exportData
                        extension = ".svg"
                    }

                    const saved = await saveExport(
                        `${filename}${extension}`,
                        fileContent,
                    )
                    if (saved !== "cancelled" && successMessage)
                        toast.success(
                            saved === "download-started"
                                ? dict.save.downloadStarted
                                : successMessage,
                            {
                                position: "bottom-left",
                                duration: 2500,
                            },
                        )
                } catch (error) {
                    toast.error(
                        error instanceof Error
                            ? error.message
                            : "Could not save the drawing.",
                    )
                }
            },
        }

        // Export diagram - callback will be handled in handleDiagramExport
        drawioRef.current.exportDiagram({
            format: drawioFormat,
            message: requestId,
        })
    }

    return (
        <DiagramContext.Provider
            value={{
                chartXML,
                latestSvg,
                diagramHistory,
                setDiagramHistory,
                loadDiagram,
                handleExport,
                handleExportWithoutHistory,
                resolverRef,
                drawioRef,
                persistDiagramRef,
                handleDiagramExport,
                handleDiagramAutoSave,
                clearDiagram,
                saveDiagramToFile,
                getThumbnailSvg,
                captureValidationPng,
                isDrawioReady,
                onDrawioLoad,
                resetDrawioReady,
                showSaveDialog,
                setShowSaveDialog,
            }}
        >
            {children}
        </DiagramContext.Provider>
    )
}

export function useDiagram() {
    const context = useContext(DiagramContext)
    if (context === undefined) {
        throw new Error("useDiagram must be used within a DiagramProvider")
    }
    return context
}
