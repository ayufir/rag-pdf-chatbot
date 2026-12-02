const getCollection = require("./vector.service");

const {
    generateEmbedding
} = require("./embedding.service");

async function retrieveDocuments(question) {

    // 1. Generate Question Embedding

    const queryEmbedding = await generateEmbedding(question);

    // 2. Connect ChromaDB

    const collection = await getCollection();

    // 3. Search Similar Documents

    const results = await collection.query({

        queryEmbeddings: [queryEmbedding],

        nResults: 5,

        include: [
            "documents",
            "metadatas",
            "distances"
        ]

    });

    // 4. Format Results

    const documents = results.documents[0] || [];

    const metadatas = results.metadatas[0] || [];

    const distances = results.distances[0] || [];

    return documents.map((document, index) => ({

        content: document,

        metadata: metadatas[index],

        distance: distances[index]

    }));

}

module.exports = retrieveDocuments;
