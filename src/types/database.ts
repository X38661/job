import type {
  InterviewQuestion,
  MatchAnalysis,
  ResumeSuggestion,
} from "@/types/analysis";

export type PlanType = "free" | "pro";

export type ApplicationStatus =
  | "saved"
  | "applied"
  | "interviewing"
  | "offer"
  | "rejected";

export interface ProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  target_role: string | null;
  plan: PlanType;
  credits_remaining: number;
  created_at: string;
  updated_at: string;
}

export interface ResumeRow {
  id: string;
  user_id: string;
  title: string;
  file_name: string;
  file_size: number;
  page_count: number;
  character_count: number;
  extracted_text: string;
  storage_path: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface AnalysisRow {
  id: string;
  user_id: string;
  resume_id: string | null;
  resume_title: string | null;
  resume_snapshot: string;
  company_name: string | null;
  job_title: string | null;
  job_description: string;
  match_score: number;
  match_summary: string;
  match_analysis: MatchAnalysis;
  resume_suggestions: ResumeSuggestion[];
  recommended_keywords: string[];
  cover_letter: string;
  interview_questions: InterviewQuestion[];
  application_status: ApplicationStatus;
  is_starred: boolean;
  status: "pending" | "completed" | "failed";
  model_used: string | null;
  created_at: string;
  updated_at: string;
}

export interface UsageLogRow {
  id: string;
  user_id: string;
  analysis_id: string | null;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  duration_ms: number;
  status: "success" | "error";
  error_message: string | null;
  created_at: string;
}
