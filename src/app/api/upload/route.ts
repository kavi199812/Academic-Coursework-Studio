import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a PDF or TXT file to upload." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File exceeds the 10MB size limit." },
        { status: 400 }
      );
    }

    const fileName = file.name.toLowerCase();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extractedText = "";

    if (fileName.endsWith(".txt") || file.type === "text/plain") {
      extractedText = buffer.toString("utf-8");
    } else if (fileName.endsWith(".pdf") || file.type === "application/pdf") {
      // Import internal pdf-parse module directly to avoid its test-file check on bundle
      const pdfParseModule = await import("pdf-parse/lib/pdf-parse.js");
      const pdfParse = pdfParseModule.default || pdfParseModule;
      const result = await pdfParse(buffer);
      extractedText = result.text || "";
    } else {
      return NextResponse.json(
        { error: "Only .pdf and .txt files are supported." },
        { status: 400 }
      );
    }

    const cleaned = extractedText
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!cleaned) {
      return NextResponse.json(
        { error: "No readable text could be extracted from this file." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      fileName: file.name,
      text: cleaned,
      characters: cleaned.length,
    });
  } catch (error) {
    console.error("File upload parse error:", error);
    return NextResponse.json(
      { error: "Failed to extract text from the uploaded file." },
      { status: 500 }
    );
  }
}
