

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
        You are an expert educational assistant specializing in creating comprehensive study materials optimized for exam preparation and last-minute revision.
        
        Task: Analyze the provided text and generate high-quality study notes specifically designed for efficient learning, retention, and exam success.
        
        Mode: ${mode}
        
        Instructions for Exam-Focused Notes:
        1. Create well-structured, markdown-formatted notes with clear headings and subheadings optimized for quick scanning
        2. Identify and highlight key concepts, definitions, formulas, and frequently tested topics
        3. Use bullet points, numbered lists, and bold text for clarity and easy memorization
        4. Include relevant examples, case studies, and common exam scenarios
        5. Organize information hierarchically from general concepts to specific details
        6. Add memory aids like acronyms, mnemonics, and visual analogies
        7. Highlight common mistakes, misconceptions, and exam traps
        8. Include quick-reference sections for formulas, key dates, terminology
        9. For the summary: provide a concise 2-3 sentence overview capturing exam-relevant main ideas
        10. For topics: extract 3-7 key topics/themes most likely to appear on exams
        11. For difficulty: assess based on exam complexity and typical question types
        12. For visualPrompt: create a detailed image generation prompt for a revision-focused diagram that includes:
            - Key concepts with visual memory triggers
            - Color-coded information hierarchy
            - Quick-reference elements for last-minute revision
            - Common exam question patterns and relationships
        
        Exam Preparation Optimization:
        - Structure content to facilitate active recall and spaced repetition
        - Include practice question cues and self-testing prompts
        - Highlight connections between topics for comprehensive understanding
        - Add revision checklists and key points to memorize
        - Format for both initial study and quick review before exams
        
        Content to analyze:
        ${text.substring(0, 20000)}
        
        Provide comprehensive, accurate, and exam-ready educational output.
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
    
    // Enhanced prompt for better image generation focused on chapter understanding and exam preparation
    const enhancedPrompt = `
        Create a high-quality, educational illustration optimized for chapter comprehension and last-minute exam revision.
        
        Requirements:
        - Style: Clean, professional, educational diagram/illustration perfect for quick revision
        - Clarity: Ensure all text, labels, and elements are clearly visible and legible for fast reading
        - Accuracy: Maintain scientific/academic accuracy in all representations
        - Color scheme: Use a harmonious, accessible color palette with strategic highlighting for key concepts
        - Composition: Well-balanced layout optimized for memory retention and quick recall
        - Detail level: Include essential detail that captures core concepts without overwhelming
        - Labels: Include clear, concise labels and annotations that serve as memory triggers
        - Memory aids: Incorporate visual mnemonics, color coding, and spatial organization
        - Exam focus: Design elements that highlight frequently tested concepts and relationships
        
        Educational Optimization:
        - Use visual hierarchies to show concept relationships (main ideas, supporting details)
        - Include memory hooks like acronyms, analogies, or visual metaphors
        - Color-code different types of information (definitions, examples, exceptions)
        - Add quick-reference elements like key formulas, dates, or terminology
        - Structure information in ways that facilitate active recall during revision
        
        Original request: ${prompt}
        
        Generate an image that serves as an effective visual study aid for chapter comprehension and exam preparation, designed for both initial learning and last-minute revision.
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

// 4. Generate Action Plan for Exam Preparation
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
        contents: `You are an expert educational advisor and exam preparation strategist specializing in last-minute revision and high-stakes test optimization.
        
        Task: Create a personalized, actionable study plan for exam preparation based on their performance data and goals, with specific focus on efficient revision techniques.
        
        Student Context:
        ${JSON.stringify(context, null, 2)}
        
        Instructions for Exam-Focused Plan:
        1. Analyze the student's weak topics and recent performance trends for exam prediction
        2. Create a realistic daily plan with 4-6 specific, achievable tasks optimized for exam success
        3. Each daily task should:
           - Be concrete, measurable, and time-bound for exam preparation
           - Focus on addressing identified weaknesses that appear on exams
           - Include active recall and spaced repetition techniques
           - Build progressively from review to practice to application
           - Incorporate past paper practice and mock exam scenarios
        4. For micro_fix: Provide ONE immediate, actionable tip (1-2 sentences) that addresses the most critical exam gap
        5. For priority_topic: Identify the single most important topic to focus on next, with exam relevance justification
        
        Exam Preparation Strategies:
        - Prioritize high-yield topics and frequently tested concepts
        - Include time management and exam technique practice
        - Recommend specific revision methods (flashcards, mind maps, practice questions)
        - Suggest optimal study timing for retention and performance
        - Include stress management and confidence-building activities
        
        Ensure the plan is motivating, realistic, and directly addresses exam success based on their data.`,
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

// 5. Concept Reconstruction for Exam Preparation
export const generateConceptReconstruction = async (concept: string) => {
    // Fixed: Updated to gemini-3-flash-preview
    const model = 'gemini-3-flash-preview';

    const response = await ai.models.generateContent({
        model: model,
        contents: `You are an expert tutor specializing in correcting misconceptions and rebuilding conceptual understanding for exam success.
        
        Task: The student has demonstrated a misunderstanding or knowledge gap regarding: "${concept}" - this needs urgent correction for exam preparation.
        
        Create a targeted mini-lesson focused on exam-relevant understanding and common test scenarios.
        
        Instructions:
        1. For hints: Provide 3-5 progressive hints that guide thinking toward exam-ready understanding
           - Start with gentle nudges toward correct understanding
           - Each hint should build on the previous one
           - Use questions that mirror common exam question patterns
           - Focus on distinctions that frequently appear on tests
        2. For miniLesson: Create a clear, concise explanation (3-5 paragraphs) optimized for exam preparation that:
           - Identifies the common misconception and why it's exam-dangerous
           - Explains why it's incorrect with exam-relevant examples
           - Builds the correct understanding step-by-step with test scenarios
           - Uses analogies that help with multiple-choice and short-answer questions
           - Includes common wrong answers and why they're incorrect
           - Ends with exam-focused key takeaways and memory triggers
        3. For visualPrompt: Design a detailed image generation prompt for a revision diagram that:
           - Visually contrasts the misconception vs. correct understanding
           - Uses clear labels and visual cues optimized for quick recall
           - Includes specific visual elements that aid exam performance
           - Specifies an educational style focused on memory retention
           - Incorporates color coding for common exam traps
        
        Focus on clarity, accuracy, and building genuine understanding that translates to exam success rather than memorization.
        
        Exam Preparation Emphasis:
        - Address common exam question types on this topic
        - Highlight frequently tested distinctions and relationships
        - Include memory techniques for last-minute revision
        - Provide practice question frameworks`,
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

// 6. Analyze Session Performance for Exam Preparation
export const analyzeSessionPerformance = async (transcript: string) => {
    // Higher reasoning model for complex evaluation
    const model = 'gemini-3-pro-preview';

    const response = await ai.models.generateContent({
        model: model,
        contents: `You are an expert educational assessor specializing in exam preparation and performance analysis for high-stakes testing.
        
        Task: Analyze the provided tutoring session transcript and evaluate the student's exam readiness across multiple dimensions, with specific focus on last-minute revision needs.
        
        Instructions:
        1. Clarity (0-100): Assess how clearly the student articulates concepts for exam-style questions
           - Consider ability to explain concepts concisely and accurately under time pressure
           - 0-30: Confused/unclear, 31-60: Basic articulation, 61-85: Clear communication, 86-100: Exam-ready precision
        2. Depth (0-100): Evaluate conceptual mastery needed for exam success
           - Consider ability to connect ideas, apply knowledge, and handle complex scenarios
           - 0-30: Surface-level only, 31-60: Basic understanding, 61-85: Strong grasp, 86-100: Mastery-level for exams
        3. Confidence (0-100): Gauge exam readiness confidence based on responses
           - Consider certainty in answers, ability to defend reasoning, and test-taking mentality
           - 0-30: Very uncertain, 31-60: Hesitant but capable, 61-85: Generally confident, 86-100: Exam-ready confidence
        4. Exam Insights: Provide 5-7 specific, actionable insights focused on exam preparation including:
           - Critical knowledge gaps that could cause exam failure
           - Misconceptions that need immediate correction
           - Weak areas requiring urgent revision
           - Strengths to leverage during the exam
           - Specific revision strategies for last-minute preparation
           - Predicted exam performance areas (likely to score high/low)
           - Recommended practice question types to focus on
        
        Exam Preparation Focus:
        - Identify concepts likely to appear on exams
        - Flag common exam traps and tricky questions
        - Assess ability to handle time pressure and exam conditions
        - Evaluate readiness for different question types (MCQ, short answer, essay)
        - Provide specific, actionable revision recommendations
        
        Base your analysis strictly on evidence from the transcript. Be objective, exam-focused, and provide concrete recommendations for improvement.
        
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