require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

async function generateEmbedding(text) {

    const response = await ai.models.embedContent({
        model: "gemini-embedding-001",
        contents: text
    });

    return response.embeddings[0].values;
}

async function generateBatchEmbeddings(chunks) {

    const embeddings = [];

    for (const chunk of chunks) {

        const vector = await generateEmbedding(chunk);

        embeddings.push(vector);
    }

    return embeddings;
}

module.exports = {
    generateEmbedding,
    generateBatchEmbeddings
};
