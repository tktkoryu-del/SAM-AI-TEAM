import { checkKieCredentials } from "./kie";

export type VideoProviderName = "agnes" | "fal" | "google" | "kie" | "heygen";

export async function selectVideoProvider(): Promise<VideoProviderName> {
  const requested = (process.env.VIDEO_PROVIDER || "agnes") as VideoProviderName;
  // KIE credentials are checked read-only. If they fail and a free Agnes key
  // exists, fail over automatically rather than leaving video generation blocked.
  if (requested === "kie" && process.env.AGNES_API_KEY && !(await checkKieCredentials())) {
    return "agnes";
  }
  return requested;
}
