

import { GoogleGenAI, Type } from "@google/genai";
import { DashboardStats, Note, UserProfile, ActionPlan, QuizQuestion, NoteGenerationMode } from "../types";

// Initialize AI
// The API key must be obtained exclusively from the environment variable process.env.API_KEY
// Correct initialization per guidelines: always use named parameter { apiKey: process.env.API_KEY }
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// 1. Process Note Content
// Fixed: Type '"summary"' is not assignable to type 'NoteGenerationMode'. Changed default value to 'summary_notes'.
export const processNoteContent = async (text: string, mode: NoteGenerationMode = 'summary_notes') => {
    // Fixed: Using gemini-3-flash-preview for general text tasks as per guidelines
    const modelId = 'gemini-3-flash-preview';

    const prompt = `
        Analyze the following text and generate study notes.
        Mode: ${mode}
        Text: ${text.substring(0, 20000)}
    `;

    const response = await ai.models.generateContent({
        model: modelId,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    structuredContent: { type: Type.STRING, description: "Markdown formatted structured notes" },
                    summary: { type: Type.STRING, description: "Short summary of the content" },
                    topics: { type: Type.ARRAY, items: { type: Type.STRING }, description: "List of key topics" },
                    difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
                    visualPrompt: { type: Type.STRING, description: "Prompt to generate a visual aid for this content" }
                },
                required: ["structuredContent", "summary", "topics", "difficulty", "visualPrompt"]
            }
        }
    });

    return JSON.parse(response.text || "{}");
};

// 2. Generate Visual (Image or Video)
export const generateNanoBananaVisual = async (prompt: string, isVideo: boolean, inputImage?: { data: string, mimeType: string }) => {
    // Image Generation using gemini-2.5-flash-image
    // Note: Video generation (Veo) has been removed as per request. content isVideo param is ignored.
    const model = 'gemini-2.5-flash-image';
    const response = await ai.models.generateContent({
        model: model,
        contents: {
            parts: [{ text: prompt }]
        },
        config: {
            // responseMimeType is not supported for nano banana
        }
    });

    // Extract image
    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return {
                url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`,
                type: 'image' as const
            };
        }
    }
    return { url: '', type: 'image' as const };
};

// 3. Extract Text from Image
export const extractTextFromImage = async (base64Data: string, mimeType: string) => {
    // Fixed: Updated to gemini-3-flash-preview
    const model = 'gemini-3-flash-preview';
    // Clean base64 header if present
    const base64 = base64Data.split(',')[1] || base64Data;

    const response = await ai.models.generateContent({
        model: model,
        contents: {
            parts: [
                { inlineData: { mimeType: mimeType, data: base64 } },
                { text: "Extract all legible text from this image. Return only the text." }
            ]
        }
    });
    return response.text || "";
};

// 4. Generate Action Plan
export const generateActionPlan = async (user: UserProfile, stats: DashboardStats, recentNotes: Note[]) => {
    // Fixed: Updated to gemini-3-flash-preview
    const model = 'gemini-3-flash-preview';

    const context = {
        userGoal: user.study_category,
        weakTopics: stats.weak_topics,
        recentScores: stats.recent_sessions_list.map(s => s.score),
        notesAvailable: recentNotes.map(n => n.title)
    };

    const response = await ai.models.generateContent({
        model: model,
        contents: `Generate a study action plan based on this student context: ${JSON.stringify(context)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    daily_plan: { type: Type.ARRAY, items: { type: Type.STRING } },
                    micro_fix: { type: Type.STRING },
                    priority_topic: { type: Type.STRING }
                },
                required: ["daily_plan", "micro_fix", "priority_topic"]
            }
        }
    });

    return JSON.parse(response.text || "{}") as ActionPlan;
};

// 5. Concept Reconstruction
export const generateConceptReconstruction = async (concept: string) => {
    // Fixed: Updated to gemini-3-flash-preview
    const model = 'gemini-3-flash-preview';

    const response = await ai.models.generateContent({
        model: model,
        contents: `The student misunderstood: "${concept}". Create a mini lesson to reconstruct this concept.`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    hints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    miniLesson: { type: Type.STRING },
                    visualPrompt: { type: Type.STRING }
                },
                required: ["hints", "miniLesson", "visualPrompt"]
            }
        }
    });

    return JSON.parse(response.text || "{}");
};

// 6. Analyze Session Performance
export const analyzeSessionPerformance = async (transcript: string) => {
    // Higher reasoning model for complex evaluation
    const model = 'gemini-3-pro-preview';

    const response = await ai.models.generateContent({
        model: model,
        contents: `Analyze this tutoring session transcript. Rate the student (0-100) on Clarity, Depth of knowledge, and Confidence. Provide insights.\n\nTranscript:\n${transcript}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    clarity: { type: Type.INTEGER },
                    depth: { type: Type.INTEGER },
                    confidence: { type: Type.INTEGER },
                    insights: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ["clarity", "depth", "confidence", "insights"]
            }
        }
    });

    return JSON.parse(response.text || "{}");
};

// 7. Generate Quiz
export const generateQuiz = async (topic: string, level: string, board?: string) => {
    // Fixed: Updated to gemini-3-flash-preview
    const model = 'gemini-3-flash-preview';

    const prompt = `Generate a quiz about "${topic}".
    Level: ${level}.
    ${board ? `Board/Curriculum: ${board}.` : ''}
    Generate 5 MCQ questions.`;

    const response = await ai.models.generateContent({
        model: model,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        id: { type: Type.STRING },
                        type: { type: Type.STRING, enum: ['mcq', 'short_answer'] },
                        question: { type: Type.STRING },
                        options: { type: Type.ARRAY, items: { type: Type.STRING } },
                        correct_answer: { type: Type.STRING },
                        explanation: { type: Type.STRING }
                    },
                    required: ["id", "type", "question", "correct_answer", "explanation"]
                }
            }
        }
    });

    return JSON.parse(response.text || "[]") as QuizQuestion[];
};