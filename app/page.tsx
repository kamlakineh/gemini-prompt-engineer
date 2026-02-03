"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Send,
  User,
  Plus,
  MessageSquare,
  Search,
  Menu,
  Moon,
  Sun,
  Sparkles,
  Zap,
  Bot,
  Trash2,
  Copy,
  Check,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import clsx from "clsx";

// --- Configuration ---
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

type Message = { role: "user" | "assistant"; content: string };
type ChatSession = { id: string; title?: string };

// --- Copy Button Component ---
const CopyButton = ({ text }: { text: string }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="absolute top-2 right-2 p-1.5 rounded-md bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-gray-500 dark:text-gray-300"
      title="Copy to clipboard"
    >
      {copied ? (
        <Check size={14} className="text-green-500" />
      ) : (
        <Copy size={14} />
      )}
    </button>
  );
};

export default function GeminiClone() {
  // --- State ---
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<"consultant" | "fast">("consultant");
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Solves hydration mismatch for themes
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  // --- 1. Load Chats List ---
  const refreshChatList = async () => {
    const { data } = await supabase
      .from("chats")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setChats(data);
  };

  useEffect(() => {
    refreshChatList();
  }, []);

  // --- 2. Load Specific Chat ---
  const loadChat = async (id: string) => {
    setActiveChatId(id);
    setSidebarOpen(false);
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("chat_id", id)
      .order("created_at", { ascending: true });

    if (data) {
      setMessages(
        data.map((m: any) => ({
          role: m.role === "model" ? "assistant" : m.role,
          content: m.content,
        })),
      );
    }
  };

  // --- 3. Create New Chat ---
  const createNewChat = async () => {
    setMessages([]);
    setInput("");
    setSidebarOpen(false);
    const { data } = await supabase
      .from("chats")
      .insert([{}])
      .select()
      .single();
    if (data) {
      setChats([data, ...chats]);
      setActiveChatId(data.id);
      return data.id;
    }
    return null;
  };

  // --- 4. Delete Chat ---
  const deleteChat = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); // Prevent triggering loadChat
    const confirmDelete = window.confirm("Delete this conversation?");
    if (!confirmDelete) return;

    await supabase.from("chats").delete().eq("id", id);
    setChats(chats.filter((c) => c.id !== id));

    if (activeChatId === id) {
      setActiveChatId(null);
      setMessages([]);
    }
  };

  // --- 5. Send Message ---
  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const currentInput = input;
    setInput("");
    setIsLoading(true);

    let chatId = activeChatId;
    if (!chatId) {
      chatId = await createNewChat();
    }

    const newMessages = [
      ...messages,
      { role: "user", content: currentInput } as Message,
    ];
    setMessages(newMessages);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: newMessages, // Send new state to include user msg
          message: currentInput,
          chatId: chatId,
          mode: mode,
        }),
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let aiContent = "";

      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        aiContent += chunk;

        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1].content = aiContent;
          return updated;
        });
      }
      refreshChatList();
    } catch (err) {
      console.error(err);
      alert("Error generating response.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const filteredChats = useMemo(() => {
    return chats.filter((c) =>
      c.title?.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [chats, searchQuery]);

  return (
    <div className="flex h-screen bg-[#F0F4F9] dark:bg-[#0d0d0d] text-gray-900 dark:text-gray-100 font-sans transition-colors duration-300">
      {/* Sidebar */}
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-50 w-72 bg-[#F0F4F9] dark:bg-[#131314] transform transition-transform duration-300 ease-in-out md:translate-x-0 md:static md:inset-auto border-r dark:border-gray-800",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex flex-col h-full p-4">
          <button
            onClick={() => createNewChat()}
            className="flex items-center gap-3 bg-[#DDE3EA] dark:bg-[#282A2C] hover:opacity-80 text-sm font-medium py-3 px-4 rounded-full transition-all mb-6"
          >
            <Plus size={18} className="text-gray-500" /> <span>New Chat</span>
          </button>

          <div className="relative mb-4">
            <Search
              className="absolute left-3 top-2.5 text-gray-400"
              size={16}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-1">
            {filteredChats.map((chat) => (
              <div
                key={chat.id}
                onClick={() => loadChat(chat.id)}
                className={clsx(
                  "group flex items-center justify-between p-2 rounded-lg text-sm transition-colors cursor-pointer",
                  activeChatId === chat.id
                    ? "bg-[#C2E7FF] dark:bg-[#004A77] font-medium"
                    : "hover:bg-[#E3E3E3] dark:hover:bg-[#282A2C]",
                )}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <MessageSquare size={16} className="shrink-0" />
                  <span className="truncate">{chat.title || "New Chat"}</span>
                </div>
                {/* Delete Button (Visible on hover or active) */}
                <button
                  onClick={(e) => deleteChat(e, chat.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 dark:hover:bg-red-900 rounded text-gray-500 hover:text-red-500 transition-all"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-gray-300 dark:border-gray-700 flex justify-between items-center">
            <div className="flex items-center gap-2 text-sm font-medium">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold text-xs">
                AI
              </div>
              Prompt Engineer
            </div>
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            >
              {mounted &&
                (theme === "dark" ? <Sun size={18} /> : <Moon size={18} />)}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative h-full bg-white dark:bg-[#0d0d0d] md:rounded-l-3xl overflow-hidden shadow-2xl">
        <header className="md:hidden flex items-center justify-between p-4 border-b dark:border-gray-800">
          <button onClick={() => setSidebarOpen(true)}>
            <Menu />
          </button>
          <span className="font-semibold">Prompt Generator</span>
          <div className="w-6"></div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-6 opacity-80">
              <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/20 rounded-2xl flex items-center justify-center">
                <Bot size={40} className="text-blue-500" />
              </div>
              <div className="space-y-2">
                <h1 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500">
                  Prompt Engineer
                </h1>
                <p className="text-gray-500 dark:text-gray-400">
                  Select a mode and describe your goal.
                </p>
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <div
                key={i}
                className="flex gap-4 max-w-3xl mx-auto w-full group"
              >
                <div
                  className={clsx(
                    "w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1",
                    m.role === "user"
                      ? "bg-gray-200 dark:bg-gray-800"
                      : "bg-blue-600 text-white shadow-lg shadow-blue-500/30",
                  )}
                >
                  {m.role === "user" ? (
                    <User size={16} />
                  ) : (
                    <Sparkles size={16} />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm text-gray-500 dark:text-gray-400 mb-1">
                    {m.role === "user" ? "You" : "AI Consultant"}
                  </div>

                  <div className="prose dark:prose-invert max-w-none text-[15px] leading-7">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        // Custom Code Block with Copy Button
                        code({
                          node,
                          inline,
                          className,
                          children,
                          ...props
                        }: any) {
                          const match = /language-(\w+)/.exec(className || "");
                          return !inline ? (
                            <div className="relative my-4 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#1A1A1A]">
                              <div className="flex items-center justify-between px-4 py-2 bg-gray-100 dark:bg-[#252526] border-b border-gray-200 dark:border-gray-700">
                                <span className="text-xs text-gray-500 font-mono lowercase">
                                  {match?.[1] || "text"}
                                </span>
                                <CopyButton
                                  text={String(children).replace(/\n$/, "")}
                                />
                              </div>
                              <div className="overflow-x-auto p-4">
                                <code className={className} {...props}>
                                  {children}
                                </code>
                              </div>
                            </div>
                          ) : (
                            <code
                              className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-sm font-mono"
                              {...props}
                            >
                              {children}
                            </code>
                          );
                        },
                      }}
                    >
                      {m.content}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white dark:bg-[#0d0d0d]">
          <div className="max-w-3xl mx-auto bg-[#F0F4F9] dark:bg-[#1E1F20] rounded-[24px] p-3 relative shadow-sm focus-within:shadow-md transition-shadow">
            {/* Mode Toggles */}
            <div className="absolute -top-12 left-0 flex gap-2">
              <button
                onClick={() => setMode("consultant")}
                className={clsx(
                  "px-4 py-1.5 rounded-full text-xs font-medium flex items-center gap-2 border shadow-sm transition-all",
                  mode === "consultant"
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white dark:bg-[#1E1F20] border-gray-200 dark:border-gray-700 hover:bg-gray-50",
                )}
              >
                <Sparkles size={12} /> Consultant
              </button>
              <button
                onClick={() => setMode("fast")}
                className={clsx(
                  "px-4 py-1.5 rounded-full text-xs font-medium flex items-center gap-2 border shadow-sm transition-all",
                  mode === "fast"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white dark:bg-[#1E1F20] border-gray-200 dark:border-gray-700 hover:bg-gray-50",
                )}
              >
                <Zap size={12} /> Fast
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" && !e.shiftKey && handleSubmit(e)
                }
                placeholder="Describe the prompt you need..."
                className="w-full bg-transparent border-0 focus:ring-0 resize-none max-h-32 py-3 px-3 text-gray-800 dark:text-gray-100 placeholder:text-gray-500"
                rows={1}
                style={{ minHeight: "44px" }}
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="p-3 bg-gray-900 dark:bg-white text-white dark:text-black rounded-full disabled:opacity-50 hover:scale-105 active:scale-95 transition-all"
              >
                <Send size={18} />
              </button>
            </form>
          </div>
          <div className="text-center mt-2 text-[10px] text-gray-400">
            AI can make mistakes. Verify important info.
          </div>
        </div>
      </main>
    </div>
  );
}
