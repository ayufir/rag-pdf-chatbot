const getCollection = require("./vector.service");

async function storeChunks(chunks, embeddings, filename, fileHash) {
    const collection = await getCollection();

    const ids = chunks.map(
        (_, index) => `${Date.now()}_${index}`
    );

    const metadatas = chunks.map((_, index) => ({
        filename,
        fileHash,
        chunkIndex: index
    }));

    await collection.add({
        ids,
        embeddings,
        documents: chunks,
        metadatas
    });

    return {
        success: true,
        totalStored: chunks.length
    };
}

module.exports = storeChunks;