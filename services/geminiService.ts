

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
        You are an expert educational assistant specializing in creating comprehensive study materials.
        
        Task: Analyze the provided text and generate high-quality study notes optimized for learning and retention.
        
        Mode: ${mode}
        
        Instructions:
        1. Create well-structured, markdown-formatted notes with clear headings and subheadings
        2. Identify and highlight key concepts, definitions, and important facts
        3. Use bullet points for clarity and easy scanning
        4. Include relevant examples or analogies where applicable
        5. Organize information hierarchically from general concepts to specific details
        6. For the summary: provide a concise 2-3 sentence overview capturing the main ideas
        7. For topics: extract 3-7 key topics/themes covered in the content
        8. For difficulty: assess based on complexity of concepts, prerequisite knowledge, and depth
        9. For visualPrompt: create a detailed image generation prompt that would help visualize the most important concept, including specific visual elements, style, and educational context
        
        Content to analyze:
        ${text.substring(0, 20000)}
        
        Provide comprehensive, accurate, and educationally valuable output.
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
    
    // Enhanced prompt for better image generation
    const enhancedPrompt = `
        Create a high-quality, educational illustration based on the following description.
        
        Requirements:
        - Style: Clean, professional, educational diagram/illustration
        - Clarity: Ensure all text, labels, and elements are clearly visible and legible
        - Accuracy: Maintain scientific/academic accuracy in all representations
        - Color scheme: Use a harmonious, accessible color palette suitable for learning
        - Composition: Well-balanced layout with proper spacing and visual hierarchy
        - Detail level: Include sufficient detail to convey concepts without overwhelming
        - Labels: If applicable, include clear labels and annotations
        
        Original request: ${prompt}
        
        Generate an image that effectively communicates the educational concept with visual clarity and accuracy.
    `;
    
    const response = await ai.models.generateContent({
        model: model,
        contents: {
            parts: [{ text: enhancedPrompt }]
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
                { text: `You are an expert OCR and text extraction system.
                
                Task: Extract all legible text from this image with maximum accuracy.
                
                Instructions:
                1. Carefully scan the entire image for any text content
                2. Preserve the original formatting, line breaks, and structure as much as possible
                3. Maintain proper spacing and paragraph separation
                4. If there are headers, titles, or emphasized text, preserve their hierarchy
                5. Include any visible numbers, equations, or special characters accurately
                6. If text is in multiple columns or sections, maintain logical reading order
                7. For handwritten text, provide your best interpretation
                8. If any text is unclear or partially visible, mark it with [unclear] but still attempt to extract
                9. Do not add any commentary or explanation - return ONLY the extracted text
                
                Return the extracted text exactly as it appears in the image.` }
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
        contents: `You are an expert educational advisor and study planner.
        
        Task: Create a personalized, actionable study plan for the student based on their performance data and goals.
        
        Student Context:
        ${JSON.stringify(context, null, 2)}
        
        Instructions:
        1. Analyze the student's weak topics and recent performance trends
        2. Create a realistic daily plan with 3-5 specific, achievable tasks
        3. Each daily task should:
           - Be concrete and measurable
           - Focus on addressing identified weaknesses
           - Build progressively on previous learning
           - Include a mix of review, practice, and new learning
        4. For micro_fix: Provide ONE immediate, actionable tip (1-2 sentences) that addresses the most critical gap in understanding
        5. For priority_topic: Identify the single most important topic to focus on next, with brief justification
        
        Ensure the plan is motivating, realistic, and directly addresses the student's needs based on their data.`,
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
        contents: `You are an expert tutor specializing in correcting misconceptions and rebuilding conceptual understanding.
        
        Task: The student has demonstrated a misunderstanding or knowledge gap regarding: "${concept}"
        
        Create a targeted mini-lesson to help them reconstruct accurate understanding.
        
        Instructions:
        1. For hints: Provide 3-5 progressive hints that guide thinking without giving away the answer
           - Start with gentle nudges toward correct understanding
           - Each hint should build on the previous one
           - Use questions or analogies to promote active thinking
        2. For miniLesson: Create a clear, concise explanation (3-5 paragraphs) that:
           - Identifies the common misconception
           - Explains why it's incorrect
           - Builds the correct understanding step-by-step
           - Uses relatable examples or analogies
           - Ends with a summary of the key takeaway
        3. For visualPrompt: Design a detailed image generation prompt for a diagram/illustration that:
           - Visually contrasts the misconception vs. correct understanding
           - Uses clear labels and visual cues
           - Includes specific visual elements that aid comprehension
           - Specifies an educational, clear illustration style
        
        Focus on clarity, accuracy, and building genuine understanding rather than memorization.`,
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
        contents: `You are an expert educational assessor specializing in student performance analysis.
        
        Task: Analyze the provided tutoring session transcript and evaluate the student's performance across multiple dimensions.
        
        Instructions:
        1. Clarity (0-100): Assess how clearly the student articulates their thoughts and explanations
           - Consider coherence, organization of ideas, and communication effectiveness
           - 0-30: Confused/unclear, 31-60: Somewhat clear with gaps, 61-85: Generally clear, 86-100: Exceptionally articulate
        2. Depth (0-100): Evaluate the student's depth of understanding of the subject matter
           - Consider conceptual grasp, ability to connect ideas, and application of knowledge
           - 0-30: Surface-level only, 31-60: Basic understanding, 61-85: Good depth, 86-100: Mastery-level understanding
        3. Confidence (0-100): Gauge the student's confidence level based on their responses
           - Consider certainty in answers, willingness to engage, and self-assurance vs. hesitation
           - 0-30: Very uncertain, 31-60: Somewhat hesitant, 61-85: Generally confident, 86-100: Highly confident
        4. Insights: Provide 3-5 specific, actionable insights including:
           - Identified strengths to build upon
           - Specific knowledge gaps or misconceptions
           - Recommended areas for improvement
           - Suggested next steps for learning
        
        Base your analysis strictly on evidence from the transcript. Be objective, constructive, and specific.
        
        Transcript:
        ${transcript}`,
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

    const prompt = `You are an expert quiz designer and educational assessment specialist.
    
    Task: Create a high-quality, pedagogically sound quiz on the specified topic.
    
    Topic: ${topic}
    Difficulty Level: ${level}
    ${board ? `Curriculum/Board: ${board}` : 'General curriculum'}
    
    Instructions:
    1. Generate exactly 5 Multiple Choice Questions (MCQs)
    2. For each question:
       - Write clear, unambiguous questions that test understanding, not just memorization
       - Provide 4 answer options (labeled A, B, C, D or similar)
       - Make all distractors (incorrect options) plausible but clearly wrong to those who understand the concept
       - Vary difficulty within the specified level (mix of straightforward and challenging)
       - Ensure the correct answer is definitively correct
       - Write a comprehensive explanation (2-4 sentences) that:
         * Explains why the correct answer is correct
         * Briefly addresses why common wrong answers are incorrect
         * Reinforces the underlying concept
    3. Coverage:
       - Questions should cover different aspects/subtopics within the main topic
       - Avoid repetitive or overly similar questions
       - Include a mix of conceptual understanding and application-based questions
    4. Format:
       - Use clear, grade-appropriate language
       - Avoid trick questions or ambiguous wording
       - Keep questions concise but complete
    
    Generate educationally valuable questions that accurately assess student understanding.`;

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