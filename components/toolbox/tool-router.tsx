"use client";
import type { ToolId } from "@/lib/toolbox/config";
import QrTool from "./qr-tool";
import PdfTool from "./pdf-tool";
import WritingTool from "./writing-tool";
import SaveBox from "./save-box";
import Reminders from "./reminders";
import ExcelTool from "./excel-tool";
import OcrTool from "./ocr-tool";
import SeoTool from "./seo-tool";
import ShotTool from "./screenshot-tool";
import FaviconTool from "./favicon-tool";
import TypingTool from "./typing-tool";
import IconsTool from "./icons-tool";
import ColorsTool from "./colors-tool";
import VaultTool from "./vault-tool";
import ReadingTool from "./reading-tool";
import ToolboxHub from "./toolbox-hub";

export default function ToolRouter({ tool, userId, isAdmin }: { tool: ToolId | "hub"; userId: string; isAdmin: boolean }) {
  const p = { userId, isAdmin };
  switch (tool) {
    case "qr": return <QrTool {...p} />;
    case "pdf": return <PdfTool {...p} />;
    case "writing": return <WritingTool {...p} />;
    case "savebox": return <SaveBox {...p} />;
    case "reminders": return <Reminders {...p} />;
    case "excel": return <ExcelTool {...p} />;
    case "ocr": return <OcrTool {...p} />;
    case "seo": return <SeoTool {...p} />;
    case "screenshot": return <ShotTool {...p} />;
    case "favicon": return <FaviconTool {...p} />;
    case "typing": return <TypingTool {...p} />;
    case "icons": return <IconsTool {...p} />;
    case "colors": return <ColorsTool {...p} />;
    case "vault": return <VaultTool {...p} />;
    case "reading": return <ReadingTool {...p} />;
    default: return <ToolboxHub {...p} />;
  }
}
