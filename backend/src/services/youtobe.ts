import { getRuntimeEnv } from "../runtime/runtimeEnv.js";

export const searchyoutobe = async (
    query: string
) => {
    const apiKey = getRuntimeEnv().YOUTUBE_API_KEY;
    if (!apiKey) {
        throw new Error("YOUTUBE_API_KEY is not configured.");
    }
    const url =
        `https://www.googleapis.com/youtube/v3/search` +
        `?part=snippet` +
        `&q=${encodeURIComponent(query)}` +
        `&key=${encodeURIComponent(apiKey)}` +
        `&maxResults=5` +
        `&type=video`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`YouTube API request failed: ${response.status}`);
    }
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || !("items" in data)) {
        throw new Error("YouTube API returned an invalid response.");
    }
    if (!Array.isArray(data.items)) {
        throw new Error("YouTube API returned an invalid response.");
    }
    return data.items.map((item: any) => ({
        title: item?.snippet?.title,
        description: item?.snippet?.description,
        channelTitle: item?.snippet?.channelTitle,
    }));

    // const video = await searchyoutobe(
    //     "tìm nội dung hôm nay"
    // )
    // console.log("YOUTUBE VIDEO:", video);
}