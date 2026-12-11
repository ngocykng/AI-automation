import { GoogleGenAI } from "@google/genai";

const gemini = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!, // API key từ Google AI Studio
});

const youtubeSummaryPrompt = `
Hãy tóm tắt danh sách video từ dữ liệu JSON đầu vào.
Với mỗi video, lấy tên kênh, tiêu đề và tóm tắt chủ đề chính dựa trên tiêu đề và mô tả.
Chuẩn hóa dữ liệu: xóa khoảng trắng thừa ở đầu/cuối, gộp nhiều khoảng trắng liên tiếp,
loại bỏ ký tự điều khiển và nội dung HTML/Markdown nếu có. Giữ nguyên dấu tiếng Việt,
khoảng trắng giữa các từ và dấu câu cần thiết; không tự bịa thông tin.

Chỉ trả về một JSON array hợp lệ, không thêm Markdown hay giải thích, theo đúng dạng:
[{"channelName":"Tên kênh","title":"Tiêu đề","mainTopic":"Chủ đề chính"}]
Nếu không xác định được chủ đề, để mainTopic là chuỗi rỗng.
`;

const isYouTubeVideoList = (input: string): boolean => {
    let data: unknown;

    try {
        data = JSON.parse(input);
    } catch (error) {
        if (error instanceof SyntaxError) {
            return false;
        }
        throw error;
    }

    return Array.isArray(data)
        && data.length > 0
        && data.every(
            item =>
                item !== null
                && typeof item === "object"
                && "title" in item
                && "channelTitle" in item
        );
};

async function runGroq(prompt: string) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
            model: "openai/gpt-oss-20b",
            messages: [
                { role: "user", content: prompt }
            ],
            temperature: 0.7,
        }),
    });

    if (!res.ok) {
        throw new Error(await res.text());
    }

    const data = await res.json();
    return data.choices[0].message.content;
}

async function runGemini(prompt: string, model: string) {
    const response = await gemini.models.generateContent({
        model,
        contents: [
            {
                role: "user",
                parts: [{ text: prompt }]
            }
        ],
    });

    return response.text ?? "";
}
export const runAIAgent = async (
    input: string,
    config: any
): Promise<string> => {

    const userPrompt = config?.prompt?.trim() || "";
    const prompt = isYouTubeVideoList(input)
        ? [userPrompt, youtubeSummaryPrompt].filter(Boolean).join("\n\n")
        : userPrompt;
    const provider = config?.provider || "gemini"; // 👈 chọn provider
    const model = config?.model;

    const fullPrompt = `${prompt}\n\nUser:\n${input}`;

    try {
        // ===== GEMINI =====
        if (provider === "gemini") {
            const geminiModel = model || "gemini-2.5-flash";
            return await runGemini(fullPrompt, geminiModel);
        }

        // ===== GROQ =====
        if (provider === "groq") {
            return await runGroq(fullPrompt);
        }

        return "";
    } catch (err) {
        console.log("Primary failed, switching provider...");

        // ===== FALLBACK =====
        if (provider === "gemini") {
            return await runGroq(fullPrompt);
        }

        throw err;
    }
};
