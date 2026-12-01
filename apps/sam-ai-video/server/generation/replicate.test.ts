import { beforeEach,describe,expect,it,vi } from "vitest";
import { pollReplicateVideo,replicateVideoReadiness,submitReplicateVideo } from "./replicate";
const fetchMock=vi.fn();
describe("Replicate video adapter",()=>{
 beforeEach(()=>{
  vi.unstubAllEnvs();
  vi.stubEnv("REPLICATE_API_TOKEN","test-token");
  vi.stubEnv("REPLICATE_VIDEO_ENABLED","false");
  vi.stubEnv("VIDEO_GENERATION_ENABLED","false");
  vi.stubEnv("VIDEO_GENERATION_BILLING_APPROVED","false");
  fetchMock.mockReset();
  vi.stubGlobal("fetch",fetchMock);
 });
 it("reports a configured token but keeps paid generation disabled by default",()=>{
  expect(replicateVideoReadiness()).toMatchObject({configured:true,enabled:false,model:"minimax/h3-highspeed"});
 });
 it("never submits a paid prediction without explicit approval",async()=>{
  await expect(submitReplicateVideo({prompt:"A cinematic scene",duration:8,aspectRatio:"16:9"})).rejects.toThrow("REPLICATE_VIDEO_REQUIRES_FINAL_APPROVAL");
  expect(fetchMock).not.toHaveBeenCalled();
 });
 it("maps Replicate processing predictions to running jobs",async()=>{
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({id:"pred-123",status:"processing"}),{status:200}));
  await expect(pollReplicateVideo("pred-123")).resolves.toMatchObject({id:"pred-123",status:"running",progress:null});
  expect(String(fetchMock.mock.calls[0][0])).toBe("https://api.replicate.com/v1/predictions/pred-123");
  expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer test-token");
 });
 it("rejects output URLs outside Replicate delivery hosts",async()=>{
  const { downloadReplicateVideo }=await import("./replicate");
  await expect(downloadReplicateVideo("https://example.com/output.mp4")).rejects.toThrow("REPLICATE_VIDEO_HOST_NOT_ALLOWED");
  expect(fetchMock).not.toHaveBeenCalled();
 });
});
