export type SuggestionPriority = "高" | "中" | "低";

export interface MatchAnalysis {
  score: number;
  summary: string;
  strengths: string[];
  gaps: string[];
}

export interface ResumeSuggestion {
  section: string;
  priority: SuggestionPriority;
  issue: string;
  suggestion: string;
  example?: string;
}

export interface InterviewQuestion {
  id: number;
  category: string;
  question: string;
  intent: string;
  referenceAnswer: string;
}

export interface AnalysisResult {
  matchAnalysis: MatchAnalysis;
  resumeSuggestions: ResumeSuggestion[];
  recommendedKeywords: string[];
  coverLetter: string;
  interviewQuestions: InterviewQuestion[];
}

export interface AnalyzeRequest {
  resumeText: string;
  jobDescription: string;
  resumeId?: string | null;
  resumeTitle?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
}

export interface AnalyzeApiResponse extends AnalysisResult {
  analysisId: string;
  companyName: string | null;
  jobTitle: string | null;
  creditsRemaining: number | null;
  createdAt: string;
}

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  characterCount: number;
}
