const express = require("express");
const crypto = require("crypto");
const multer = require("multer");
const { PDFParse } = require("pdf-parse");

const router = express.Router();

const createChunks = require("../services/chunk.service");
const { generateBatchEmbeddings } = require("../services/embedding.service");
const storeChunks = require("../services/store.service");
const retrieveDocuments = require("../services/retrieval.service");
const generateAnswer = require("../services/rag.service");
const getCollection = require("../services/vector.service");

// Multer Configuration
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files allowed"));
    }
  },
});

// ========================================
// PDF UPLOAD API + DUPLICATE PREVENTION
// ========================================

router.post("/upload", upload.single("pdf"), async (req, res) => {
  let parser;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload PDF",
      });
    }

    // Generate SHA-256 Hash
    const fileHash = crypto
      .createHash("sha256")
      .update(req.file.buffer)
      .digest("hex");

    // Check Duplicate PDF
    const collection = await getCollection();

    const existingPDF = await collection.get({
      where: {
        fileHash: fileHash,
      },
      include: ["metadatas"],
    });

    if (existingPDF.ids.length > 0) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        message: "This PDF has already been uploaded.",
        filename: existingPDF.metadatas[0].filename,
      });
    }

    // Extract PDF Text
    parser = new PDFParse({
      data: new Uint8Array(req.file.buffer),
    });

    const data = await parser.getText();

    console.log("PDF Extracted Successfully");

    // Create Chunks
    const chunks = createChunks(data.text);

    console.log("Total Chunks:", chunks.length);

    if (chunks.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No readable text found in PDF",
      });
    }

    // Generate Embeddings
    const embeddings = await generateBatchEmbeddings(chunks);

    console.log("Embeddings Generated");

    // Store in ChromaDB
    const result = await storeChunks(
      chunks,
      embeddings,
      req.file.originalname,
      fileHash,
    );

    console.log("Stored in ChromaDB");

    res.json({
      success: true,
      message: "PDF processed and stored successfully",
      filename: req.file.originalname,
      totalPages: data.total,
      totalChunks: chunks.length,
      totalEmbeddings: embeddings.length,
      database: result,
    });
  } catch (error) {
    console.error("RAG Pipeline Error:", error);

    res.status(500).json({
      success: false,
      message: "PDF processing failed",
      error: error.message,
    });
  } finally {
    if (parser) {
      await parser.destroy();
    }
  }
});

// ========================================
// SEMANTIC SEARCH API
// ========================================

router.post("/search", async (req, res) => {
  try {
    const question = req.body?.question;

    if (!question || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: "Question is required",
      });
    }

    const results = await retrieveDocuments(question);

    res.json({
      success: true,
      question,
      totalResults: results.length,
      results,
    });
  } catch (error) {
    console.error("Search Error:", error);

    res.status(500).json({
      success: false,
      message: "Semantic search failed",
      error: error.message,
    });
  }
});

// ========================================
// RAG CHAT API
// ========================================

router.post("/chat", async (req, res) => {
  try {
    const question = req.body?.question;

    if (!question || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: "Question is required",
      });
    }

    const result = await generateAnswer(question);

    res.json({
      success: true,
      question,
      answer: result.answer,
      sources: result.sources,
    });
  } catch (error) {
    console.error("RAG Chat Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to generate answer",
      error: error.message,
    });
  }
});

// ========================================
// VECTOR DATABASE STATISTICS API
// ========================================

router.get("/stats", async (req, res) => {
  try {
    const collection = await getCollection();

    const totalVectors = await collection.count();

    res.json({
      success: true,
      totalVectors,
      collectionName: "rag_documents",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch database statistics",
      error: error.message,
    });
  }
});

// ========================================
// GET ALL VECTORS API
// ========================================

router.get("/vectors", async (req, res) => {
  try {
    const collection = await getCollection();

    const data = await collection.get({
      include: ["documents", "metadatas"],
    });

    const vectors = data.ids.map((id, index) => ({
      id,
      content: data.documents[index],
      metadata: data.metadatas[index],
    }));

    res.json({
      success: true,
      totalVectors: vectors.length,
      vectors,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch vectors",
      error: error.message,
    });
  }
});

// ========================================
// DELETE DOCUMENT API
// ========================================

router.delete("/documents/:filename", async (req, res) => {
  try {
    const filename = req.params.filename;

    const collection = await getCollection();

    const existing = await collection.get({
      where: {
        filename: filename,
      },
      include: ["metadatas"],
    });

    if (existing.ids.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Document not found",
      });
    }

    await collection.delete({
      where: {
        filename: filename,
      },
    });

    res.json({
      success: true,
      message: "Document deleted successfully",
      deletedVectors: existing.ids.length,
    });
  } catch (error) {
    console.error("Delete Document Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete document",
      error: error.message,
    });
  }
});

// Export Router
module.exports = router;
