const { ChromaClient } = require("chromadb");

async function main() {

    const client = new ChromaClient({
        host: "localhost",
        port: 8000
    });

    // Get all collections
    const collections = await client.listCollections();

    console.log("Collections:", collections);

    // Get our collection
    const collection = await client.getCollection({
        name: "rag_documents"
    });

    // Get total records
    console.log("Total Records:", await collection.count());

    // Get stored documents and vectors
    const data = await collection.get({
        include: [
            "documents",
            "embeddings",
            "metadatas"
        ]
    });

    console.log(JSON.stringify(data, null, 2));

}

main().catch(console.error);
