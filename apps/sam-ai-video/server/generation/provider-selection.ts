import { checkKieCredentials } from "./kie";

export type VideoProviderName = "agnes" | "fal" | "google" | "kie" | "heygen" | "replicate";

export async function selectVideoProvider(): Promise<VideoProviderName> {
  const requested = (process.env.VIDEO_PROVIDER || "agnes") as VideoProviderName;
  // Keep the free-only deployment on Agnes. KIE is a paid provider and must
  // never be selected while its explicit enable flag is off, even if its key
  // later becomes valid. When enabled, credentials are still checked read-only.
  if (requested === "kie" && process.env.AGNES_API_KEY) {
    if (process.env.KIE_VIDEO_ENABLED !== "true" || !(await checkKieCredentials())) {
      return "agnes";
    }
  }
  return requested;
}
