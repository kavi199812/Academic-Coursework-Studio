export interface SectionTemplate {
  title: string;
  targetWords: number;
  instructions: string;
  isReferenceList?: boolean;
}

export const CASE_STUDY_6000_TEMPLATE: SectionTemplate[] = [
  {
    title: "Executive Summary",
    targetWords: 350,
    instructions:
      "Provide a concise, high-impact synthesis of the organization, core management challenges identified, analytical frameworks applied, and prioritized strategic recommendations.",
  },
  {
    title: "Introduction & Case Context",
    targetWords: 500,
    instructions:
      "Establish the academic purpose of the report, industry backdrop, scope of analysis, and key strategic questions addressed in the case study.",
  },
  {
    title: "Organizational Profile",
    targetWords: 600,
    instructions:
      "Detail the organization's history, ownership structure, core products/services, market positioning, and recent financial/operational performance using verified facts.",
  },
  {
    title: "Assessment of Current Management Practices - Balanced Scorecard",
    targetWords: 1300,
    instructions:
      "Critically evaluate current performance across all four Balanced Scorecard perspectives: Financial, Customer, Internal Business Processes, and Learning & Growth.",
  },
  {
    title: "Interaction of Functions - McKinsey 7S Framework",
    targetWords: 1100,
    instructions:
      "Analyze alignment and friction across the Hard Ss (Strategy, Structure, Systems) and Soft Ss (Shared Values, Style, Staff, Skills), emphasizing cross-functional dependencies.",
  },
  {
    title: "Problem Analysis - SWOT, PESTLE & Porter's Five Forces",
    targetWords: 1200,
    instructions:
      "Diagnose internal and external root causes of strategic challenges by integrating SWOT, macro-environmental PESTLE factors, and industry structure via Porter's Five Forces.",
  },
  {
    title: "Proposed Solutions & Implementation Plan",
    targetWords: 700,
    instructions:
      "Present prioritized, actionable recommendations linked directly to the diagnosed problems, including timeline phases, resource requirements, KPIs, and risk mitigation.",
  },
  {
    title: "Conclusion",
    targetWords: 300,
    instructions:
      "Synthesize the core findings, reiterate the strategic trajectory required for sustainable competitive advantage, and close with final academic reflections.",
  },
  {
    title: "Harvard Reference List",
    targetWords: 0,
    instructions:
      "Compile and format all cited academic and industry sources alphabetically in strict Harvard referencing style.",
    isReferenceList: true,
  },
];

export const BLANK_PROJECT_TEMPLATE: SectionTemplate[] = [
  {
    title: "Introduction",
    targetWords: 500,
    instructions: "Introduce the topic, context, and objectives of the assignment.",
  },
  {
    title: "Harvard Reference List",
    targetWords: 0,
    instructions: "Alphabetical Harvard-formatted list of cited references.",
    isReferenceList: true,
  },
];

export function countWords(text: string): number {
  const cleaned = text
    .replace(/[#*_`>~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(" ").filter(Boolean).length;
}
