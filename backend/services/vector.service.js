const { ChromaClient } = require("chromadb");

const client = new ChromaClient({
    host: "localhost",
    port: 8000
});

async function getCollection() {

    const collection = await client.getOrCreateCollection({
        name: "rag_documents",
        metadata: {
            "hnsw:space": "cosine"
        }
    });

    return collection;
}

module.exports = getCollection;
