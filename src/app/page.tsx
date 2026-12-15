import { Suspense } from "react";
import { JobAssistantApp } from "@/components/JobAssistantApp";
import { createClient } from "@/lib/supabase/server";
import type { AnalysisRow, ProfileRow, ResumeRow } from "@/types/database";

async function JobAssistantLoader() {
  let initialUser: { id: string; email: string | null } | null = null;
  let initialProfile: ProfileRow | null = null;
  let initialResumes: ResumeRow[] = [];
  let initialAnalyses: AnalysisRow[] = [];
  let dbNotInitialized = false;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      initialUser = { id: user.id, email: user.email ?? null };

      const [profileRes, resumesRes, analysesRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("resumes")
          .select("*")
          .order("updated_at", { ascending: false }),
        supabase
          .from("analyses")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      if (
        profileRes.error?.code === "PGRST205" ||
        resumesRes.error?.code === "PGRST205" ||
        analysesRes.error?.code === "PGRST205"
      ) {
        dbNotInitialized = true;
      } else {
        initialProfile = (profileRes.data as ProfileRow | null) ?? null;
        initialResumes = (resumesRes.data as ResumeRow[] | null) ?? [];
        initialAnalyses = (analysesRes.data as AnalysisRow[] | null) ?? [];
      }
    }
  } catch {
    // Fallback to logged-out shell if Supabase is unreachable during prerender.
  }

  return (
    <JobAssistantApp
      initialUser={initialUser}
      initialProfile={initialProfile}
      initialResumes={initialResumes}
      initialAnalyses={initialAnalyses}
      dbNotInitialized={dbNotInitialized}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          正在加载 AI 求职助手…
        </div>
      }
    >
      <JobAssistantLoader />
    </Suspense>
  );
}
