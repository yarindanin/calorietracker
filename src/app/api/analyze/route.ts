import { NextResponse } from "next/server";
import type { NutritionEstimate } from "@/types/meal";

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

const cleanJsonString = (value: string) =>
  value.replace(/```json/g, "").replace(/```/g, "").trim();

export async function POST(req: Request) {
  try {
    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey) {
      return NextResponse.json(
        { error: "Missing GEMINI_API_KEY in environment variables." },
        { status: 500 },
      );
    }

    const formData = await req.formData();
    const file = formData.get("image");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No image file was provided." },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Image = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = file.type || "image/jpeg";

    const prompt = `
You are a nutrition expert.
Analyze the food image and return only a JSON object with these exact keys:
{
  "foodName": "string",
  "calories": number,
  "protein": number,
  "carbs": number,
  "fat": number
}
Rules:
- calories should be integer
- protein, carbs, fat should be numbers in grams
- no extra keys
- no markdown
- if uncertain, provide a best estimate
`.trim();

    const geminiResponse = await fetch(`${GEMINI_API_URL}?key=${geminiApiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64Image,
                },
              },
            ],
          },
        ],
      }),
    });

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      return NextResponse.json(
        { error: `Gemini request failed: ${errorText}` },
        { status: 502 },
      );
    }

    const geminiData = await geminiResponse.json();
    const rawText =
      geminiData?.candidates?.[0]?.content?.parts?.[0]?.text?.toString() ?? "";

    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini returned an empty response." },
        { status: 502 },
      );
    }

    const parsed = JSON.parse(cleanJsonString(rawText)) as NutritionEstimate;

    const normalized: NutritionEstimate = {
      foodName: parsed.foodName || "ארוחה",
      calories: Math.round(Number(parsed.calories || 0)),
      protein: Number(parsed.protein || 0),
      carbs: Number(parsed.carbs || 0),
      fat: Number(parsed.fat || 0),
    };

    return NextResponse.json(normalized);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error while analyzing image.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
