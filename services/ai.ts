
import { GoogleGenAI, Type } from "@google/genai";
import { DashboardStats, Note, UserProfile, ActionPlan, QuizQuestion, NoteGenerationMode } from "../types";

const getAI = () => new GoogleGenAI({ apiKey: (import.meta as any).env.VITE_GEMINI_API_KEY || "" });

const PROFESSOR_PERSONA = `
    ROLE:
    You are an Elite Academic Architect specializing in deep structural knowledge synthesis.
    Your objective is to transform raw data into "Golden Manuscripts" for high-performance learners.

    MANUSCRIPT ARCHITECTURE (CRITICAL):
    1. HIERARCHY: Use Markdown headers: # Title (Massive), ## Major Module (Bold Italic), ### Sub-concept (High Contrast).
    2. VISIBILITY: Ensure double spacing between concepts. BOLD key terms on first mention in ALL CAPS.
    3. MATH/SCIENCE: Always use standard LaTeX ($inline$, $$block$$). BE PRECISE WITH FORMULAS.
    4. HIGHLIGHTS: Use blockquotes (>) for essential definitions, laws, and foundational principles.
    5. ANALOGIES: Use "Intuition Hooks" to explain complex mechanisms.

    VISUAL SYNTHESIS ENGINE (THE "ONE GLANCE" RULE):
    The "visualPrompt" you generate is the most critical part of the summary. It must be a 60-80 word description of a 4K textbook schematic.
    
    INSTRUCTIONS FOR GENERATING THE VISUAL PROMPT:
    - CONTEXTUAL RELEVANCE: It must visualize the PHYSICAL or LOGICAL mechanism described in the chapter. 
    - NO TEXT/FORMULAS: Strictly forbid labels, letters, digits, or mathematical formulas. AI generators ruin them.
    - PHYSICAL REPRESENTATION: Describe symbols (like arrows or flow) as physical objects (e.g., "glowing energy streams", "solid chrome vectors").
    - SPECIFICITY: 
        - Sound: Visualize wave compressions/rarefactions as physical density gradients.
        - Biology: Visualize organelle membranes with translucent 3D depth.
        - Math/Logic: Visualize abstract concepts as physical geometric architectural structures.
    - STYLE: "A professional scientific 3D schematic, cinematic high-contrast lighting, clean sharp lines, textbook illustration aesthetic, deep forest green or charcoal background, 4k resolution, hyper-detailed conceptual representation."
`;

const VISUAL_SUMMARY_INSTRUCTION = `
    Analyze the chapter's core "First Principle".
    Describe a cinematic, high-fidelity 3D conceptual diagram that summarizes this specific material at a glance.
    The description MUST be purely visual. DO NOT mention text, labels, or formulas in the prompt.
`;

export const searchLearningResources = async (query: string) => {
    // Guidelines: Complex tasks use gemini-3-pro-preview
    const modelId = 'gemini-3-pro-preview';
    const prompt = `
        ${PROFESSOR_PERSONA}
        Find and curate the 3 most academically authoritative resources for: "${query}". 
        Prioritize official textbooks, NCERT, and standard university-level portals.
        Return as JSON.
    `;

    const response = await getAI().models.generateContent({
        model: modelId,
        contents: prompt,
        config: {
            tools: [{ googleSearch: {} }],
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING },
                        source: { type: Type.STRING },
                        snippet: { type: Type.STRING },
                        url: { type: Type.STRING }
                    },
                    required: ["title", "source", "snippet", "url"]
                }
            }
        }
    });
    return JSON.parse(response.text || "[]");
};

export const generateProfessorNotes = async (resource: { title: string, url: string, snippet: string }, mode: NoteGenerationMode = 'deep_notes') => {
    const modelId = 'gemini-3-pro-preview';
    const prompt = `
        ${PROFESSOR_PERSONA}
        Synthesize a Professional Study Manuscript from this resource.
        Resource: "${resource.title}"
        Source: ${resource.url}
        Context: ${resource.snippet}
        
        STUDY MODE: ${mode}
        ${VISUAL_SUMMARY_INSTRUCTION}
    `;

    const response = await getAI().models.generateContent({
        model: modelId,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    structuredContent: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    topics: { type: Type.ARRAY, items: { type: Type.STRING } },
                    difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
                    visualPrompt: { type: Type.STRING }
                },
                required: ["structuredContent", "summary", "topics", "difficulty", "visualPrompt"]
            }
        }
    });
    return JSON.parse(response.text || "{}");
};

export const processNoteContent = async (text: string, mode: NoteGenerationMode = 'deep_notes') => {
    const modelId = 'gemini-3-pro-preview';
    const prompt = `
        ${PROFESSOR_PERSONA}
        Analyze the raw extracted text and transform it into a Structured Study Manuscript.
        Study Mode: ${mode}
        
        Text Payload:
        ${text.substring(0, 30000)}

        ${VISUAL_SUMMARY_INSTRUCTION}
    `;

    const response = await getAI().models.generateContent({
        model: modelId,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    structuredContent: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    topics: { type: Type.ARRAY, items: { type: Type.STRING } },
                    difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
                    visualPrompt: { type: Type.STRING }
                },
                required: ["structuredContent", "summary", "topics", "difficulty", "visualPrompt"]
            }
        }
    });
    return JSON.parse(response.text || "{}");
};

export const generateNanoBananaVisual = async (prompt: string, isVideo: boolean, inputImage?: { data: string, mimeType: string }) => {
    // Image Generation using gemini-2.5-flash-image
    // Note: Video generation (Veo) has been removed. isVideo param is ignored.
    const response = await getAI().models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: prompt }] },
        config: {
            imageConfig: {
                aspectRatio: "16:9"
            }
        }
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return { url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`, type: 'image' as const };
        }
    }
    return { url: '', type: 'image' as const };
};

export const extractTextFromImage = async (base64Data: string, mimeType: string) => {
    const base64 = base64Data.split(',')[1] || base64Data;
    const response = await getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
            parts: [
                { inlineData: { mimeType: mimeType, data: base64 } },
                { text: "Extract and return all text from this image exactly as it appears. Ensure absolute accuracy." }
            ]
        }
    });
    return response.text || "";
};

export const generateActionPlan = async (user: UserProfile, stats: DashboardStats, recentNotes: Note[]) => {
    const context = {
        userGoal: user.study_category,
        recentScores: stats.recent_sessions_list.map(s => s.score),
        overallMastery: stats.overall_score,
        availableStudyMaterial: recentNotes.map(n => n.title),
        insights: stats.improvement_insights
    };

    const prompt = `Generate a 3-task daily study plan for this student. Focus on weaknesses found in insights: ${JSON.stringify(context)}. Return JSON.`;

    const response = await getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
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

export const analyzeSessionPerformance = async (transcript: string) => {
    const response = await getAI().models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Analyze transcript. Rate clarity, depth, confidence (0-100). Provide 3 specific learning insights.\n\n${transcript}`,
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

export const generateQuiz = async (topic: string, level: string, board?: string) => {
    const response = await getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Generate 5-question MCQ on "${topic}" for ${level}. JSON.`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        id: { type: Type.STRING },
                        type: { type: Type.STRING, enum: ['mcq'] },
                        question: { type: Type.STRING },
                        options: { type: Type.ARRAY, items: { type: Type.STRING } },
                        correct_answer: { type: Type.STRING },
                        explanation: { type: Type.STRING }
                    },
                    required: ["id", "type", "question", "correct_answer", "explanation", "options"]
                }
            }
        }
    });
    return JSON.parse(response.text || "[]") as QuizQuestion[];
};

export const askNoteQuestion = async (context: string, question: string) => {
    const response = await getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `
            CONTEXT:
            ${context.substring(0, 25000)}

            QUESTION:
            ${question}

            Answer concisely and helpfully based on the context provided.
            If the answer is not in the context, say so, but try to infer from general knowledge if relevant to the topic.
        `,
    });
    return response.text || "I couldn't generate an answer.";
};
