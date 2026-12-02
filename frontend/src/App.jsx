import { useState, useEffect, useRef } from "react";
import {
  MessageSquare,
  Plus,
  Upload,
  Send,
  Database,
  FileText,
  Loader2,
  Search,
  RefreshCw,
  Trash2,
  History,
} from "lucide-react";

import {
  uploadPDF,
  sendMessage,
  getVectorStats,
  getVectors,
  deleteDocument,
  searchDocuments,
  createConversation,
  getConversations,
  getConversation,
  saveMessage,
  deleteConversation,
} from "./services/api";

function App() {
  const [page, setPage] = useState("chat");

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [deletingConversationId, setDeletingConversationId] = useState(null);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [uploadedFile, setUploadedFile] = useState("");

  const [stats, setStats] = useState(null);
  const [vectors, setVectors] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedVector, setSelectedVector] = useState(null);

  // Semantic Search
  const [semanticQuestion, setSemanticQuestion] = useState("");
  const [semanticResults, setSemanticResults] = useState([]);
  const [semanticLoading, setSemanticLoading] = useState(false);
  const [semanticError, setSemanticError] = useState("");

  const fileInputRef = useRef(null);

  // Chat History: load conversations from MongoDB
  const loadConversations = async () => {
    try {
      const result = await getConversations();
      setConversations(result.conversations || []);
    } catch (error) {
      console.error("Chat history loading error:", error);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  const handleNewChat = () => {
    setPage("chat");
    setMessages([]);
    setMessage("");
    setActiveConversationId(null);
  };

  const handleOpenConversation = async (id) => {
    if (!id) return;

    setHistoryLoading(true);
    try {
      const result = await getConversation(id);
      setActiveConversationId(id);
      setMessages(result.conversation?.messages || []);
      setPage("chat");
    } catch (error) {
      console.error("Open conversation error:", error);
      alert(
        error.response?.data?.message || "Unable to open this conversation.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDeleteConversation = async (id) => {
    if (!id || deletingConversationId) return;

    const confirmed = window.confirm("Delete this conversation permanently?");
    if (!confirmed) return;

    setDeletingConversationId(id);
    try {
      await deleteConversation(id);
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
      await loadConversations();
    } catch (error) {
      console.error("Delete conversation error:", error);
      alert(error.response?.data?.message || "Unable to delete conversation.");
    } finally {
      setDeletingConversationId(null);
    }
  };

  // PDF Upload
  const handleUpload = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (file.type !== "application/pdf") {
      alert("Please select a PDF file.");
      e.target.value = "";
      return;
    }

    setUploading(true);

    try {
      const result = await uploadPDF(file);

      setUploadedFile(file.name);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `PDF uploaded successfully! ${result.totalChunks} chunks stored in Vector Database.`,
        },
      ]);

      // Refresh vectors if Vector Explorer is currently open
      if (page === "vectors") {
        await loadVectors();
      }
    } catch (error) {
      alert(error.response?.data?.message || "PDF upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  // Chat: save user and assistant messages in MongoDB
  const handleSend = async (e) => {
    e.preventDefault();

    if (!message.trim() || loading) return;

    const question = message.trim();
    setMessage("");
    setLoading(true);

    const userMessage = { role: "user", content: question, sources: [] };
    setMessages((prev) => [...prev, userMessage]);

    try {
      let conversationId = activeConversationId;

      if (!conversationId) {
        const created = await createConversation("New Chat");
        conversationId = created.conversation._id;
        setActiveConversationId(conversationId);
      }

      await saveMessage(conversationId, userMessage);

      const result = await sendMessage(question);
      const assistantMessage = {
        role: "assistant",
        content: result.answer || "I couldn't generate an answer.",
        sources: result.sources || [],
      };

      setMessages((prev) => [...prev, assistantMessage]);
      await saveMessage(conversationId, assistantMessage);
      await loadConversations();
    } catch (error) {
      console.error("Chat Error:", error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            error.response?.data?.message ||
            "Something went wrong. Check your backend.",
          sources: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Semantic Search
  const handleSemanticSearch = async (e) => {
    e.preventDefault();

    if (!semanticQuestion.trim() || semanticLoading) return;

    setSemanticLoading(true);
    setSemanticError("");
    setSemanticResults([]);

    try {
      const result = await searchDocuments(semanticQuestion.trim());

      setSemanticResults(result.results || []);

      if (!result.results || result.results.length === 0) {
        setSemanticError(
          "No relevant documents found. Please upload a PDF first.",
        );
      }
    } catch (error) {
      console.error("Semantic Search Error:", error);

      setSemanticError(
        error.response?.data?.message ||
          "Semantic search failed. Please try again.",
      );
    } finally {
      setSemanticLoading(false);
    }
  };

  // Load Vector Database
  const loadVectors = async () => {
    try {
      const [statsData, vectorData] = await Promise.all([
        getVectorStats(),
        getVectors(),
      ]);

      setStats(statsData);
      setVectors(vectorData.vectors || []);
    } catch (error) {
      console.error("Vector loading error:", error);
      alert("Unable to load Vector Database.");
    }
  };

  // Delete all vectors belonging to one document
  const handleDeleteDocument = async (filename) => {
    if (!filename || deleting) return;

    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${filename}" and all its stored chunks? This cannot be undone.`,
    );

    if (!confirmDelete) return;

    setDeleting(true);

    try {
      const result = await deleteDocument(filename);

      setSelectedVector(null);

      await loadVectors();

      alert(`${result.message}\nDeleted vectors: ${result.deletedVectors}`);
    } catch (error) {
      console.error("Delete Document Error:", error);

      alert(
        error.response?.data?.message ||
          "Failed to delete document. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (page === "vectors") {
      loadVectors();
    }
  }, [page]);

  const filteredVectors = vectors.filter((vector) => {
    const content = vector.content?.toLowerCase() || "";
    const filename = vector.metadata?.filename?.toLowerCase() || "";

    return (
      content.includes(searchTerm.toLowerCase()) ||
      filename.includes(searchTerm.toLowerCase())
    );
  });

  return (
    <div className="flex h-screen bg-[#09090b] text-white">
      {/* Sidebar */}
      <aside className="w-64 bg-[#111113] border-r border-white/10 p-4 flex flex-col">
        <h1 className="text-2xl font-bold mb-8">
          RAG<span className="text-blue-500">AI</span>
        </h1>

        <button
          onClick={handleNewChat}
          className={`flex items-center gap-3 p-3 rounded-lg ${
            page === "chat" ? "bg-blue-600" : "hover:bg-white/5"
          }`}
        >
          <Plus size={18} />
          New Chat
        </button>

        <div className="mt-8">
          <p className="text-xs text-gray-500 mb-3">WORKSPACE</p>

          <button
            onClick={() => setPage("chat")}
            className={`flex items-center gap-3 p-3 rounded-lg w-full ${
              page === "chat" ? "bg-white/10" : "hover:bg-white/5"
            }`}
          >
            <MessageSquare size={18} />
            AI Chat
          </button>

          <button
            onClick={() => setPage("search")}
            className={`flex items-center gap-3 p-3 rounded-lg w-full ${
              page === "search" ? "bg-white/10" : "hover:bg-white/5"
            }`}
          >
            <Search size={18} />
            Semantic Search
          </button>

          <button
            onClick={() => setPage("vectors")}
            className={`flex items-center gap-3 p-3 rounded-lg w-full ${
              page === "vectors" ? "bg-white/10" : "hover:bg-white/5"
            }`}
          >
            <Database size={18} />
            Vector Explorer
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-3 p-3 hover:bg-white/5 rounded-lg w-full"
          >
            <Upload size={18} />
            Upload PDF
          </button>
        </div>

        {/* CHAT HISTORY */}
        <div className="mt-6 flex-1 min-h-0 overflow-y-auto">
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-3 px-2">
            <History size={14} />
            CHAT HISTORY
          </div>

          {historyLoading && (
            <p className="text-xs text-gray-500 px-2 py-2">Loading chats...</p>
          )}

          {!historyLoading && conversations.length === 0 && (
            <p className="text-xs text-gray-600 px-2 py-2">
              No saved chats yet.
            </p>
          )}

          <div className="space-y-1">
            {conversations.map((conversation) => (
              <div
                key={conversation._id}
                className={`group flex items-center gap-1 rounded-lg ${
                  activeConversationId === conversation._id
                    ? "bg-white/10"
                    : "hover:bg-white/5"
                }`}
              >
                <button
                  onClick={() => handleOpenConversation(conversation._id)}
                  className="flex-1 min-w-0 text-left p-2 text-sm truncate"
                  title={conversation.title}
                >
                  {conversation.title || "New Chat"}
                </button>
                <button
                  onClick={() => handleDeleteConversation(conversation._id)}
                  disabled={deletingConversationId === conversation._id}
                  className="p-2 text-gray-500 hover:text-red-400 opacity-70 hover:opacity-100 disabled:opacity-30"
                  title="Delete conversation"
                  aria-label="Delete conversation"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-auto border-t border-white/10 pt-4 text-sm text-gray-500">
          RAG AI Assistant
          <p className="text-xs mt-1">Powered by Gemini</p>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 border-b border-white/10 flex items-center justify-between px-6">
          <h2 className="font-semibold">
            {page === "chat"
              ? "AI Assistant"
              : page === "search"
                ? "Semantic Search"
                : "Vector Database Explorer"}
          </h2>

          <span className="text-xs bg-green-500/10 text-green-400 px-3 py-1 rounded-full">
            System Online
          </span>
        </header>

        {/* CHAT PAGE */}
        {page === "chat" && (
          <>
            <section className="flex-1 overflow-y-auto p-6">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <div className="text-5xl mb-5">✦</div>

                  <h1 className="text-3xl font-bold mb-3">
                    How can I help you today?
                  </h1>

                  <p className="text-gray-400">
                    Upload a PDF and ask questions about its content.
                  </p>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-6">
                  {messages.map((item, index) => (
                    <div
                      key={index}
                      className={`flex ${
                        item.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl p-4 ${
                          item.role === "user"
                            ? "bg-blue-600"
                            : "bg-[#18181b] border border-white/10"
                        }`}
                      >
                        <p className="whitespace-pre-wrap leading-7">
                          {item.content}
                        </p>

                        {item.sources?.length > 0 && (
                          <div className="mt-4 border-t border-white/10 pt-3">
                            <p className="text-xs text-gray-400 mb-2">
                              Sources
                            </p>

                            {item.sources.map((source, i) => (
                              <div
                                key={i}
                                className="text-xs text-blue-300 mb-1"
                              >
                                <FileText size={13} className="inline mr-2" />
                                {source.filename} — Chunk {source.chunkIndex}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {loading && (
                    <div className="flex items-center gap-2 text-gray-400">
                      <Loader2 size={18} className="animate-spin" />
                      AI is thinking...
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Chat Input */}
            <div className="p-5 border-t border-white/10">
              <form
                onSubmit={handleSend}
                className="max-w-3xl mx-auto bg-[#18181b] border border-white/10 rounded-2xl p-4"
              >
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask anything about your documents..."
                  className="w-full bg-transparent outline-none resize-none min-h-16 text-white placeholder-gray-500"
                />

                <div className="flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="flex items-center gap-2 text-sm text-gray-400 hover:text-white disabled:opacity-50"
                  >
                    <Upload size={17} />
                    {uploading ? "Uploading..." : "Upload PDF"}
                  </button>

                  <button
                    type="submit"
                    disabled={!message.trim() || loading}
                    className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 p-3 rounded-xl"
                  >
                    <Send size={18} />
                  </button>
                </div>
              </form>
            </div>
          </>
        )}

        {/* SEMANTIC SEARCH PAGE */}
        {page === "search" && (
          <section className="flex-1 overflow-y-auto p-6">
            <div className="max-w-5xl mx-auto">
              <div className="mb-8">
                <h1 className="text-2xl font-bold">Semantic Search</h1>
                <p className="text-gray-400 text-sm mt-2">
                  Search your PDFs by meaning, not just exact keywords.
                </p>
              </div>

              <form
                onSubmit={handleSemanticSearch}
                className="bg-[#18181b] border border-white/10 rounded-xl p-4"
              >
                <label className="block text-sm text-gray-300 mb-3">
                  What would you like to find in your documents?
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={semanticQuestion}
                    onChange={(e) => setSemanticQuestion(e.target.value)}
                    placeholder="e.g. Which technologies are mentioned in my resume?"
                    className="flex-1 min-w-0 bg-black/30 border border-white/10 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={!semanticQuestion.trim() || semanticLoading}
                    className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-5 py-3 rounded-lg"
                  >
                    {semanticLoading ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <Search size={18} />
                    )}
                    {semanticLoading ? "Searching..." : "Search"}
                  </button>
                </div>
              </form>

              {semanticError && (
                <div className="mt-5 rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-4 text-sm text-yellow-300">
                  {semanticError}
                </div>
              )}

              {semanticResults.length > 0 && (
                <div className="mt-8">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-semibold text-lg">Search Results</h2>
                    <span className="text-sm text-gray-400">
                      {semanticResults.length} matching chunks
                    </span>
                  </div>

                  <div className="space-y-4">
                    {semanticResults.map((result, index) => {
                      const distance = Number(result.distance);
                      const similarity = Number.isFinite(distance)
                        ? Math.max(0, Math.min(100, (1 - distance) * 100))
                        : null;

                      return (
                        <article
                          key={`${result.metadata?.filename || "document"}-${result.metadata?.chunkIndex ?? index}-${index}`}
                          className="bg-[#18181b] border border-white/10 rounded-xl p-5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                            <div className="min-w-0">
                              <p className="text-blue-300 text-sm break-all">
                                <FileText size={15} className="inline mr-2" />
                                {result.metadata?.filename ||
                                  "Unknown document"}
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                Chunk {result.metadata?.chunkIndex ?? "—"}
                              </p>
                            </div>
                            {similarity !== null && (
                              <div className="shrink-0 rounded-lg bg-green-500/10 px-3 py-2">
                                <p className="text-xs text-gray-400">
                                  Similarity (approx.)
                                </p>
                                <p className="text-lg font-semibold text-green-400">
                                  {similarity.toFixed(1)}%
                                </p>
                              </div>
                            )}
                          </div>

                          <p className="text-sm text-gray-300 whitespace-pre-wrap leading-7">
                            {result.content}
                          </p>

                          {Number.isFinite(distance) && (
                            <p className="text-xs text-gray-500 mt-4">
                              Cosine distance: {distance.toFixed(4)}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}

              {!semanticResults.length &&
                !semanticError &&
                !semanticLoading && (
                  <div className="text-center text-gray-500 py-16">
                    <Search size={34} className="mx-auto mb-4 opacity-50" />
                    <p>Enter a question above to find relevant PDF content.</p>
                  </div>
                )}
            </div>
          </section>
        )}

        {/* VECTOR EXPLORER PAGE */}
        {page === "vectors" && (
          <section className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h1 className="text-2xl font-bold">Vector Database</h1>

                  <p className="text-gray-400 text-sm mt-2">
                    Explore your stored PDF chunks and metadata.
                  </p>
                </div>

                <button
                  onClick={loadVectors}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg text-sm"
                >
                  <RefreshCw size={16} />
                  Refresh
                </button>
              </div>

              {/* Statistics */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
                <div className="bg-[#18181b] border border-white/10 rounded-xl p-5">
                  <Database className="text-blue-400 mb-4" size={25} />

                  <p className="text-gray-400 text-sm">Total Vectors</p>

                  <h2 className="text-3xl font-bold mt-2">
                    {stats?.totalVectors ?? "..."}
                  </h2>
                </div>

                <div className="bg-[#18181b] border border-white/10 rounded-xl p-5">
                  <FileText className="text-green-400 mb-4" size={25} />

                  <p className="text-gray-400 text-sm">Total Chunks</p>

                  <h2 className="text-3xl font-bold mt-2">{vectors.length}</h2>
                </div>

                <div className="bg-[#18181b] border border-white/10 rounded-xl p-5">
                  <Upload className="text-purple-400 mb-4" size={25} />

                  <p className="text-gray-400 text-sm">Unique Documents</p>

                  <h2 className="text-3xl font-bold mt-2">
                    {new Set(vectors.map((v) => v.metadata?.filename)).size}
                  </h2>
                </div>
              </div>

              {/* Search */}
              <div className="bg-[#18181b] border border-white/10 rounded-xl p-4 mb-5 flex items-center gap-3">
                <Search size={20} className="text-gray-400" />

                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search PDF filename or chunk content..."
                  className="bg-transparent outline-none w-full text-sm"
                />
              </div>

              {/* Vector Table */}
              <div className="bg-[#18181b] border border-white/10 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-white/10">
                  <h2 className="font-semibold">Stored Vectors</h2>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/5 text-gray-400">
                      <tr>
                        <th className="p-4">Vector ID</th>
                        <th className="p-4">Document</th>
                        <th className="p-4">Chunk</th>
                        <th className="p-4">Content Preview</th>
                        <th className="p-4">Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredVectors.map((vector) => (
                        <tr
                          key={vector.id}
                          className="border-t border-white/5 hover:bg-white/5"
                        >
                          <td className="p-4 text-gray-400 font-mono text-xs">
                            {vector.id}
                          </td>

                          <td className="p-4 text-blue-300">
                            {vector.metadata?.filename}
                          </td>

                          <td className="p-4">{vector.metadata?.chunkIndex}</td>

                          <td className="p-4 text-gray-400 max-w-xs">
                            {vector.content?.slice(0, 90)}...
                          </td>

                          <td className="p-4">
                            <div className="flex items-center gap-4">
                              <button
                                onClick={() => setSelectedVector(vector)}
                                className="text-blue-400 hover:text-blue-300"
                              >
                                View
                              </button>

                              <button
                                onClick={() =>
                                  handleDeleteDocument(
                                    vector.metadata?.filename,
                                  )
                                }
                                disabled={deleting}
                                className="text-red-400 hover:text-red-300 disabled:opacity-50"
                              >
                                {deleting ? "Deleting..." : "Delete"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {filteredVectors.length === 0 && (
                    <p className="text-center text-gray-500 p-8">
                      No vectors found.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Vector Detail Modal */}
      {selectedVector && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-[#18181b] border border-white/10 rounded-xl p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-bold">Vector Details</h2>

              <button
                onClick={() => setSelectedVector(null)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-gray-400 mb-2">Vector ID</p>

            <p className="text-xs font-mono break-all mb-5">
              {selectedVector.id}
            </p>

            <p className="text-sm text-gray-400 mb-2">Document</p>

            <p className="mb-5">{selectedVector.metadata?.filename}</p>

            <p className="text-sm text-gray-400 mb-2">Chunk Index</p>

            <p className="mb-5">{selectedVector.metadata?.chunkIndex}</p>

            <p className="text-sm text-gray-400 mb-2">Extracted Content</p>

            <div className="bg-black/30 rounded-lg p-4 text-sm text-gray-300 whitespace-pre-wrap leading-7">
              {selectedVector.content}
            </div>
          </div>
        </div>
      )}

      {/* Hidden PDF Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        onChange={handleUpload}
        className="hidden"
      />
    </div>
  );
}

export default App;
