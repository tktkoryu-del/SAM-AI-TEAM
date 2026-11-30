import { beforeEach,describe,expect,it,vi } from "vitest";
import { downloadAgnesVideo,pollAgnesVideo,submitAgnesVideo } from "./agnes";
const fetchMock=vi.fn();
describe("Agnes video adapter",()=>{
 beforeEach(()=>{vi.unstubAllEnvs();vi.stubEnv("AGNES_API_KEY","test-key");vi.stubEnv("VIDEO_GENERATION_ENABLED","true");vi.stubEnv("VIDEO_GENERATION_BILLING_APPROVED","true");fetchMock.mockReset();vi.stubGlobal("fetch",fetchMock);});
 it("submits the current 2.5 Flash request contract",async()=>{
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({video_id:"task-123"}),{status:200}));
  await expect(submitAgnesVideo({prompt:"A cinematic scene",duration:8,aspectRatio:"16:9"})).resolves.toBe("task-123");
  const [url,options]=fetchMock.mock.calls[0];
  expect(url).toBe("https://apihub.agnes-ai.com/v1/videos");
  expect(options.headers.Authorization).toBe("Bearer test-key");
  expect(JSON.parse(options.body)).toMatchObject({model:"agnes-video-2.5-flash",prompt:"A cinematic scene",mode:"text",seconds:"8",size:"720P",aspect_ratio:"16:9",n:1});
 });
 it("submits a reference image using the documented keyframe mode",async()=>{
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({video_id:"keyframe-123"}),{status:200}));
  await expect(submitAgnesVideo({prompt:"Animate this opening frame",duration:8,aspectRatio:"9:16",firstFrameUrl:"https://sam-ai-video.onrender.com/api/assets/reference?id=asset&expires=1900000000&signature=abc"})).resolves.toBe("keyframe-123");
  const body=JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body).toMatchObject({mode:"keyframe",first_frame:"https://sam-ai-video.onrender.com/api/assets/reference?id=asset&expires=1900000000&signature=abc",seconds:"8",aspect_ratio:"9:16"});
 });
 it("allows the explicitly free Flash model without paid billing approval",async()=>{
  vi.stubEnv("VIDEO_GENERATION_ENABLED","false");vi.stubEnv("VIDEO_GENERATION_BILLING_APPROVED","false");
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({video_id:"free-123"}),{status:200}));
  await expect(submitAgnesVideo({prompt:"A free model scene",duration:5,aspectRatio:"16:9"})).resolves.toBe("free-123");
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe("agnes-video-2.5-flash");
 });
 it("does not submit paid work when approval flags are absent",async()=>{
  vi.stubEnv("AGNES_VIDEO_MODEL","agnes-video-2.5");
  vi.stubEnv("VIDEO_GENERATION_ENABLED","false");
  vi.stubEnv("VIDEO_GENERATION_BILLING_APPROVED","false");
  await expect(submitAgnesVideo({prompt:"scene",duration:8,aspectRatio:"16:9"})).rejects.toThrow("VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL");
  expect(fetchMock).not.toHaveBeenCalled();
 });
 it("polls with model_name and reads completed video URL",async()=>{
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({status:"completed",progress:100,video_url:"https://cdn.agnes-ai.com/video.mp4"}),{status:200}));
  const result=await pollAgnesVideo("task-123");
  expect(result).toMatchObject({id:"task-123",status:"succeeded",progress:100,videoUrl:"https://cdn.agnes-ai.com/video.mp4"});
  expect(String(fetchMock.mock.calls[0][0])).toContain("model_name=agnes-video-2.5-flash");
 });
 it("reads the documented top-level url field from a completed poll response",async()=>{\n  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({status:"completed",progress:100,url:"https://cdn.agnes-ai.com/result.mp4"}),{status:200}));\n  await expect(pollAgnesVideo("task-url")).resolves.toMatchObject({status:"succeeded",progress:100,videoUrl:"https://cdn.agnes-ai.com/result.mp4"});\n });\n it("downloads only trusted HTTPS video hosts",async()=>{
  fetchMock.mockResolvedValueOnce(new Response(new Uint8Array([0,1,2]),{status:200,headers:{"content-type":"video/mp4","content-length":"3"}}));
  const result=await downloadAgnesVideo("https://cdn.agnes-ai.com/video.mp4");
  expect(result.mime).toBe("video/mp4");
  expect(result.bytes.length).toBe(3);
  await expect(downloadAgnesVideo("https://example.com/video.mp4")).rejects.toThrow("provider_video_host_not_allowed");
 });
 it("rejects durations outside the free model range",async()=>{
  await expect(submitAgnesVideo({prompt:"scene",duration:30,aspectRatio:"16:9"})).rejects.toThrow("duration_not_supported");
  expect(fetchMock).not.toHaveBeenCalled();
 });
});
