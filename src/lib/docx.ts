import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  TableOfContents,
  TextRun,
} from "docx";
import { countWords } from "./templates";

export interface ExportSection {
  title: string;
  content: string;
  isReferenceList: boolean;
  order: number;
}

export interface ExportProjectData {
  title: string;
  moduleCode: string;
  targetWords: number;
  studentName: string;
  references: string;
  sections: ExportSection[];
}

const FONT_NAME = "Times New Roman";
const BODY_SIZE = 24; // 12pt in half-points
const LINE_SPACING_1_5 = 360; // 1.5x line spacing (240 = 1.0x)
const A4_WIDTH = 11906; // 210mm in twips
const A4_HEIGHT = 16838; // 297mm in twips
const MARGIN_1_INCH = 1440; // 1 inch in twips

/**
 * Parses inline markdown (**bold**, *italic*) into Times New Roman 12pt TextRuns.
 */
function parseInlineRuns(text: string, size = BODY_SIZE): TextRun[] {
  const runs: TextRun[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      runs.push(
        new TextRun({
          text: text.slice(lastIndex, match.index),
          font: FONT_NAME,
          size,
        })
      );
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      runs.push(
        new TextRun({
          text: token.slice(2, -2),
          font: FONT_NAME,
          size,
          bold: true,
        })
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      runs.push(
        new TextRun({
          text: token.slice(1, -1),
          font: FONT_NAME,
          size,
          italics: true,
        })
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    runs.push(
      new TextRun({
        text: text.slice(lastIndex),
        font: FONT_NAME,
        size,
      })
    );
  }

  if (runs.length === 0) {
    runs.push(new TextRun({ text, font: FONT_NAME, size }));
  }

  return runs;
}

/**
 * Converts Markdown content of a section into formatted Word paragraphs.
 */
function markdownToParagraphs(
  markdown: string,
  isReferenceList: boolean
): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");

  let buffer: string[] = [];

  const flushParagraph = () => {
    const joined = buffer.join(" ").trim();
    buffer = [];
    if (!joined) return;

    paragraphs.push(
      new Paragraph({
        alignment: isReferenceList ? AlignmentType.LEFT : AlignmentType.JUSTIFIED,
        spacing: {
          line: LINE_SPACING_1_5,
          after: 160,
        },
        indent: isReferenceList
          ? { left: 720, hanging: 720 }
          : undefined,
        children: parseInlineRuns(joined),
      })
    );
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      continue;
    }

    if (isReferenceList) {
      flushParagraph();
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: {
            line: LINE_SPACING_1_5,
            after: 140,
          },
          indent: { left: 720, hanging: 720 },
          children: parseInlineRuns(line.replace(/^[-*]\s+/, "")),
        })
      );
      continue;
    }

    if (line.startsWith("### ")) {
      flushParagraph();
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 200, after: 100, line: LINE_SPACING_1_5 },
          children: [
            new TextRun({
              text: line.replace(/^###\s+/, ""),
              font: FONT_NAME,
              size: 24,
              bold: true,
              color: "1E293B",
            }),
          ],
        })
      );
      continue;
    }

    if (line.startsWith("## ")) {
      flushParagraph();
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120, line: LINE_SPACING_1_5 },
          children: [
            new TextRun({
              text: line.replace(/^##\s+/, ""),
              font: FONT_NAME,
              size: 26,
              bold: true,
              color: "0F172A",
            }),
          ],
        })
      );
      continue;
    }

    if (line.startsWith("# ")) {
      flushParagraph();
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120, line: LINE_SPACING_1_5 },
          children: [
            new TextRun({
              text: line.replace(/^#\s+/, ""),
              font: FONT_NAME,
              size: 26,
              bold: true,
              color: "0F172A",
            }),
          ],
        })
      );
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      flushParagraph();
      paragraphs.push(
        new Paragraph({
          bullet: { level: 0 },
          alignment: AlignmentType.JUSTIFIED,
          spacing: { line: LINE_SPACING_1_5, after: 100 },
          children: parseInlineRuns(line.replace(/^[-*]\s+/, "")),
        })
      );
      continue;
    }

    buffer.push(line);
  }

  flushParagraph();
  return paragraphs;
}

export async function generateCourseworkDocx(
  project: ExportProjectData
): Promise<Buffer> {
  const orderedSections = [...project.sections].sort(
    (a, b) => a.order - b.order
  );
  const bodySections = orderedSections.filter((s) => !s.isReferenceList);
  const refSections = orderedSections.filter((s) => s.isReferenceList);

  const totalBodyWords = bodySections.reduce(
    (sum, s) => sum + countWords(s.content),
    0
  );

  const formattedDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const children: (Paragraph | TableOfContents)[] = [];

  // 1. Cover Page
  children.push(
    new Paragraph({
      spacing: { before: 1600, after: 200 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: project.moduleCode
            ? project.moduleCode.toUpperCase()
            : "ACADEMIC COURSEWORK REPORT",
          font: FONT_NAME,
          size: 26,
          bold: true,
          color: "334155",
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 400, after: 400 },
      alignment: AlignmentType.CENTER,
      border: {
        top: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1" },
        bottom: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1" },
      },
      children: [
        new TextRun({
          text: project.title,
          font: FONT_NAME,
          size: 40, // 20pt
          bold: true,
          color: "0F172A",
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 1200, after: 160 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `Prepared by: `,
          font: FONT_NAME,
          size: BODY_SIZE,
          bold: true,
        }),
        new TextRun({
          text: project.studentName,
          font: FONT_NAME,
          size: BODY_SIZE,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 160 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `Module Code: `,
          font: FONT_NAME,
          size: BODY_SIZE,
          bold: true,
        }),
        new TextRun({
          text: project.moduleCode || "N/A",
          font: FONT_NAME,
          size: BODY_SIZE,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 160 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `Submission Date: `,
          font: FONT_NAME,
          size: BODY_SIZE,
          bold: true,
        }),
        new TextRun({
          text: formattedDate,
          font: FONT_NAME,
          size: BODY_SIZE,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 160 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `Word Count: `,
          font: FONT_NAME,
          size: BODY_SIZE,
          bold: true,
        }),
        new TextRun({
          text: `${totalBodyWords.toLocaleString()} words (excluding references)`,
          font: FONT_NAME,
          size: BODY_SIZE,
        }),
      ],
    }),
    new Paragraph({ children: [new PageBreak()] })
  );

  // 2. Table of Contents Page
  children.push(
    new Paragraph({
      spacing: { before: 120, after: 200 },
      children: [
        new TextRun({
          text: "Table of Contents",
          font: FONT_NAME,
          size: 32, // 16pt
          bold: true,
          color: "0F172A",
        }),
      ],
    }),
    new TableOfContents("Table of Contents", {
      hyperlink: true,
      headingStyleRange: "1-3",
    }),
    new Paragraph({
      spacing: { before: 200, after: 200 },
      children: [
        new TextRun({
          text: "[Right-click the Table of Contents in Microsoft Word and select 'Update Field' to refresh page numbers.]",
          font: FONT_NAME,
          size: 20, // 10pt
          italics: true,
          color: "64748B",
        }),
      ],
    }),
    new Paragraph({ children: [new PageBreak()] })
  );

  // 3. Body Sections
  bodySections.forEach((section, index) => {
    const sectionNumber = `${index + 1}. `;
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: index === 0 ? 0 : 320, after: 160, line: LINE_SPACING_1_5 },
        children: [
          new TextRun({
            text: `${sectionNumber}${section.title}`,
            font: FONT_NAME,
            size: 28, // 14pt
            bold: true,
            color: "0F172A",
          }),
        ],
      })
    );

    if (section.content.trim()) {
      children.push(...markdownToParagraphs(section.content, false));
    } else {
      children.push(
        new Paragraph({
          spacing: { line: LINE_SPACING_1_5, after: 160 },
          children: [
            new TextRun({
              text: "[Section content pending]",
              font: FONT_NAME,
              size: BODY_SIZE,
              italics: true,
              color: "64748B",
            }),
          ],
        })
      );
    }
  });

  // 4. Reference List at the end
  const referenceContent =
    refSections
      .map((s) => s.content.trim())
      .filter(Boolean)
      .join("\n\n") || project.references.trim();

  const refTitle = refSections[0]?.title || "Harvard Reference List";

  children.push(
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 0, after: 200, line: LINE_SPACING_1_5 },
      children: [
        new TextRun({
          text: refTitle,
          font: FONT_NAME,
          size: 28,
          bold: true,
          color: "0F172A",
        }),
      ],
    })
  );

  if (referenceContent) {
    children.push(...markdownToParagraphs(referenceContent, true));
  } else {
    children.push(
      new Paragraph({
        spacing: { line: LINE_SPACING_1_5, after: 160 },
        children: [
          new TextRun({
            text: "[No references recorded]",
            font: FONT_NAME,
            size: BODY_SIZE,
            italics: true,
            color: "64748B",
          }),
        ],
      })
    );
  }

  const doc = new Document({
    features: {
      updateFields: true,
    },
    styles: {
      default: {
        document: {
          run: {
            font: FONT_NAME,
            size: BODY_SIZE,
          },
          paragraph: {
            spacing: {
              line: LINE_SPACING_1_5,
            },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_WIDTH,
              height: A4_HEIGHT,
            },
            margin: {
              top: MARGIN_1_INCH,
              right: MARGIN_1_INCH,
              bottom: MARGIN_1_INCH,
              left: MARGIN_1_INCH,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: "Page ",
                    font: FONT_NAME,
                    size: 20,
                    color: "64748B",
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: FONT_NAME,
                    size: 20,
                    color: "64748B",
                  }),
                  new TextRun({
                    text: " of ",
                    font: FONT_NAME,
                    size: 20,
                    color: "64748B",
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: FONT_NAME,
                    size: 20,
                    color: "64748B",
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return Buffer.from(buffer);
}
