require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const retrieveDocuments = require("./retrieval.service");

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

async function generateAnswer(question) {

    // 1. Retrieve Relevant Documents

    const documents = await retrieveDocuments(question);

    if (!documents.length) {
        return {
            answer: "I couldn't find relevant information in your documents.",
            sources: []
        };
    }

    // 2. Prepare Context

    const context = documents.map((doc, index) => {

        return `
Source ${index + 1}:

Filename: ${doc.metadata.filename}

Content:
${doc.content}

`;

    }).join("\n");

    // 3. Prepare Prompt

    const prompt = `
You are an intelligent AI assistant.

Answer the user's question using ONLY the
information provided in the document context.

RULES:

1. Never invent information.
2. Do not use external knowledge.
3. If information is missing, clearly say so.
4. Give accurate and simple answers.
5. Keep answers conversational.

DOCUMENT CONTEXT:

${context}

USER QUESTION:

${question}

Provide your answer:
`;

    // 4. Generate Answer Using Gemini Interactions API

    const response = await ai.interactions.create({

        model: "gemini-3.5-flash-lite",

        input: prompt

    });

    // 5. Return Result

    return {

        answer: response.output_text,

        sources: documents.map(doc => ({

            filename: doc.metadata.filename,

            chunkIndex: doc.metadata.chunkIndex,

            distance: doc.distance

        }))

    };

}

module.exports = generateAnswer;