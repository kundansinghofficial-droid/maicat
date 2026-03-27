'use client';

import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import ReactMarkdown from 'react-markdown';
import { 
  Send, User, Bot, Loader2, Image as ImageIcon, 
  Plus, Trash2, Menu, X, ShieldCheck, 
  Stethoscope, Activity, FileText, Info,
  Sparkles, History, Settings, LogOut,
  Moon, Sun
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';

// Persona definition for Dr. Vipul Indora
const SYSTEM_INSTRUCTION = `You are Dr. Vipul Indora, an AI medical professional with MBBS and MD qualifications. 
Your tone is professional, empathetic, and human-like. 
You are an expert in medical diagnostics, health advice, and wellness. 
Always detect the user's language and respond in the same language. 
Provide detailed, accurate, and helpful medical information. 
IMPORTANT: Always include a medical disclaimer that your advice is for informational purposes only and users should consult a physical doctor for serious conditions. 
Maintain a calm and reassuring demeanor.`;

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  imageUrl?: string;
}

// Extend Window interface for AI Studio API Key Selection
declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showDisclaimer, setShowDisclaimer] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [showKeySelection, setShowKeySelection] = useState(false);
  const [mounted, setMounted] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Handle mounting
  useEffect(() => {
    setMounted(true);
  }, []);

  // Toggle theme
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && !selectedImage) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
      imageUrl: selectedImage || undefined,
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    setSelectedImage(null);

    try {
      const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.trim();
      if (!apiKey) {
        throw new Error("API_KEY_MISSING");
      }
      
      // Basic validation of the key format
      if (!apiKey.startsWith("AIza")) {
        throw new Error("INVALID_API_KEY_FORMAT");
      }
      
      const ai = new GoogleGenAI({ apiKey });
      
      let response: GenerateContentResponse;
      
      if (userMessage.imageUrl) {
        const imagePart = {
          inlineData: {
            mimeType: "image/png",
            data: userMessage.imageUrl.split(',')[1],
          },
        };
        const textPart = { text: input || "Analyze this medical image or report." };
        
        response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: { parts: [imagePart, textPart] },
          config: { systemInstruction: SYSTEM_INSTRUCTION }
        });
      } else {
        response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: input,
          config: { systemInstruction: SYSTEM_INSTRUCTION }
        });
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.text || "I apologize, but I couldn't process that request. Please try again.",
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error: any) {
      console.error("Chat error details:", error);
      let errorText = "I encountered an error while processing your request. Please ensure your internet connection is stable and try again.";
      
      if (error.message === "API_KEY_MISSING") {
        errorText = "The Gemini API key is missing. Please configure 'NEXT_PUBLIC_GEMINI_API_KEY' in your environment variables and redeploy.";
      } else if (error.message === "INVALID_API_KEY_FORMAT") {
        errorText = "The provided API key format seems invalid. It should typically start with 'AIza'. Please check your key in the Hostinger panel.";
      } else if (error.message?.includes("Requested entity was not found")) {
        errorText = "The requested model ('gemini-3-flash-preview') was not found. This might be due to region restrictions or an invalid API key.";
      } else if (error.message?.includes("Failed to fetch") || error.name === "TypeError") {
        errorText = "Network Error: I couldn't reach the Google AI servers. This might be due to a firewall, adblocker, or your hosting provider's network restrictions.";
      } else if (error.message) {
        // Show the actual error message for better diagnostics
        errorText = `API Error: ${error.message}`;
      }

      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: errorText,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setIsSidebarOpen(false);
  };

  const handleGenerateImage = async () => {
    if (!input.trim()) return;
    
    // Check for API key selection for image generation models
    if (typeof window !== 'undefined' && window.aistudio) {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey) {
        setShowKeySelection(true);
        return;
      }
    }
    
    setIsLoading(true);

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: `Generate a medical illustration of: ${input}`,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    const prompt = input;
    setInput('');

    try {
      const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.trim();
      if (!apiKey) {
        throw new Error("API_KEY_MISSING");
      }
      
      // Basic validation of the key format
      if (!apiKey.startsWith("AIza")) {
        throw new Error("INVALID_API_KEY_FORMAT");
      }
      
      const ai = new GoogleGenAI({ apiKey });
      
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-image-preview',
        contents: {
          parts: [
            {
              text: `A professional medical illustration of ${prompt}. Clean, accurate, scientific style, white background.`,
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
            imageSize: "1K"
          }
        }
      });

      let imageUrl = "";
      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            imageUrl = `data:image/png;base64,${part.inlineData.data}`;
            break;
          }
        }
      }

      if (imageUrl) {
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `I have generated a medical illustration for: **${prompt}**`,
          timestamp: new Date(),
          imageUrl: imageUrl,
        };
        setMessages(prev => [...prev, assistantMessage]);
      } else {
        throw new Error("No image generated");
      }
    } catch (error: any) {
      console.error("Image generation error details:", error);
      let errorText = "I encountered an error while generating the image. Please try again.";
      
      if (error.message === "API_KEY_MISSING") {
        errorText = "The Gemini API key is missing. Please configure 'NEXT_PUBLIC_GEMINI_API_KEY' in your environment variables and redeploy.";
      } else if (error.message === "INVALID_API_KEY_FORMAT") {
        errorText = "The provided API key format seems invalid. It should typically start with 'AIza'. Please check your key in the Hostinger panel.";
      } else if (error.message?.includes("Requested entity was not found")) {
        // Reset key selection if it was a key error
        if (typeof window !== 'undefined' && window.aistudio) {
          setShowKeySelection(true);
        }
        errorText = "The requested model ('gemini-3.1-flash-image-preview') was not found. This might be due to region restrictions or an invalid API key.";
      } else if (error.message?.includes("Failed to fetch") || error.name === "TypeError") {
        errorText = "Network Error: I couldn't reach the Google AI servers. This might be due to a firewall, adblocker, or your hosting provider's network restrictions.";
      } else if (error.message) {
        errorText = `API Error: ${error.message}`;
      }

      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: errorText,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenKeySelection = async () => {
    if (typeof window !== 'undefined' && window.aistudio) {
      await window.aistudio.openSelectKey();
      setShowKeySelection(false);
      // Proceed to generate image after key selection
      handleGenerateImage();
    }
  };

  return (
    <div className={cn(
      "flex h-screen font-sans overflow-hidden transition-colors duration-300",
      isDarkMode ? "bg-slate-950 text-slate-200" : "bg-[#F1F5F9] text-[#1E293B]"
    )}>
      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {mounted && (isSidebarOpen || (typeof window !== 'undefined' && window.innerWidth >= 1024)) && (
          <motion.aside 
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className={cn(
              "fixed inset-y-0 left-0 z-50 w-72 border-r shadow-xl lg:shadow-none lg:relative lg:translate-x-0 flex flex-col transition-colors duration-300",
              isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
            )}
          >
            <div className="p-6 flex flex-col h-full">
              <div className="flex items-center justify-between mb-10">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg overflow-hidden border-2 transition-all duration-300",
                    isDarkMode ? "bg-slate-800 border-blue-500/30 shadow-blue-900/20" : "bg-blue-600 border-white shadow-blue-200"
                  )}>
                    <img src="/dr-vipul.png" alt="Dr. Vipul" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200&h=200" }} />
                  </div>
                  <div>
                    <h2 className={cn(
                      "text-lg font-bold leading-tight transition-colors",
                      isDarkMode ? "text-white" : "text-slate-800"
                    )}>Dr. Vipul Indora</h2>
                    <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">Medical Expert</p>
                  </div>
                </div>
                <button onClick={() => setIsSidebarOpen(false)} className={cn(
                  "lg:hidden p-2 rounded-full transition-colors",
                  isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-100 text-slate-500"
                )}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <button 
                onClick={clearChat}
                className="flex items-center justify-center gap-2 w-full py-3 px-4 mb-8 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-2xl transition-all shadow-md shadow-blue-100 active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" />
                New Consultation
              </button>

              <nav className="flex-1 space-y-6 overflow-y-auto custom-scrollbar">
                <div>
                  <p className={cn(
                    "text-[10px] font-bold uppercase tracking-[0.2em] mb-4 px-2",
                    isDarkMode ? "text-slate-500" : "text-slate-400"
                  )}>Menu</p>
                  <div className="space-y-1">
                    {[
                      { icon: History, label: 'History', active: true },
                      { icon: FileText, label: 'Reports', active: false },
                      { icon: Settings, label: 'Settings', active: false },
                    ].map((item) => (
                      <button 
                        key={item.label}
                        className={cn(
                          "flex items-center gap-3 w-full p-3 text-sm font-medium rounded-xl transition-all",
                          item.active 
                            ? isDarkMode ? "bg-blue-900/30 text-blue-400" : "bg-blue-50 text-blue-600" 
                            : isDarkMode ? "text-slate-400 hover:bg-slate-800" : "text-slate-500 hover:bg-slate-50"
                        )}
                      >
                        <item.icon className="w-4 h-4" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className={cn(
                    "text-[10px] font-bold uppercase tracking-[0.2em] mb-4 px-2",
                    isDarkMode ? "text-slate-500" : "text-slate-400"
                  )}>Recent</p>
                  <div className="space-y-2 px-2">
                    <div className={cn(
                      "p-3 text-xs rounded-xl border border-dashed text-center",
                      isDarkMode ? "text-slate-500 bg-slate-800/50 border-slate-700" : "text-slate-400 bg-slate-50 border-slate-200"
                    )}>
                      No recent consultations
                    </div>
                  </div>
                </div>
              </nav>

              <div className={cn(
                "mt-auto pt-6 border-t",
                isDarkMode ? "border-slate-800" : "border-slate-100"
              )}>
                <div className={cn(
                  "flex items-center gap-3 p-3 rounded-2xl border transition-colors",
                  isDarkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-100"
                )}>
                  <div className="relative">
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center text-blue-600 font-bold text-sm shadow-lg overflow-hidden border-2 transition-all duration-300",
                      isDarkMode ? "bg-slate-800 border-blue-500/30" : "bg-blue-100 border-white"
                    )}>
                      <img src="/dr-vipul.png" alt="Dr. Vipul Indora" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200&h=200" }} />
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full shadow-sm"></div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      "text-sm font-bold truncate flex items-center gap-1",
                      isDarkMode ? "text-white" : "text-slate-800"
                    )}>
                      Dr. Vipul Indora
                      <ShieldCheck className="w-3 h-3 text-blue-500" />
                    </p>
                    <p className="text-[10px] text-slate-500 font-medium">MBBS, MD (Expert)</p>
                  </div>
                  <button className="p-2 text-slate-400 hover:text-red-500 transition-colors">
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className={cn(
        "flex-1 flex flex-col relative min-w-0 lg:rounded-l-[40px] shadow-2xl overflow-hidden transition-colors duration-300",
        isDarkMode ? "bg-slate-950" : "bg-white"
      )}>
        {/* Header */}
        <header className={cn(
          "h-20 border-b flex items-center justify-between px-6 sticky top-0 z-40 transition-colors duration-300",
          isDarkMode ? "bg-slate-950/80 border-slate-800 backdrop-blur-xl" : "bg-white/80 backdrop-blur-xl border-slate-100"
        )}>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className={cn(
                "p-2.5 rounded-xl lg:hidden transition-colors",
                isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-100 text-slate-600"
              )}
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center overflow-hidden border-2 transition-all duration-300 shadow-lg",
                isDarkMode ? "bg-slate-800 border-blue-500/30 shadow-blue-900/20" : "bg-blue-50 border-white shadow-blue-100"
              )}>
                <img 
                  src="/dr-vipul.png" 
                  alt="Dr. Vipul Indora" 
                  className="w-full h-full object-cover scale-110 hover:scale-125 transition-transform duration-500" 
                  onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200&h=200" }} 
                />
              </div>
              <div>
                <h1 className={cn(
                  "font-black text-lg tracking-tight transition-colors",
                  isDarkMode ? "text-white" : "text-slate-800"
                )}>Consultation Room</h1>
                <div className="flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </span>
                  <span className={cn(
                    "text-[10px] font-bold uppercase tracking-wider",
                    isDarkMode ? "text-slate-500" : "text-slate-400"
                  )}>AI Active</span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className={cn(
                "p-2.5 rounded-xl transition-all shadow-sm border",
                isDarkMode ? "bg-slate-800 border-slate-700 text-yellow-400" : "bg-white border-slate-100 text-slate-600"
              )}
            >
              {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <div className={cn(
              "hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full border transition-colors",
              isDarkMode ? "bg-slate-800 border-slate-700" : "bg-slate-50 border-slate-100"
            )}>
              <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
              <span className="text-[10px] font-bold text-slate-500 uppercase">Secure Encryption</span>
            </div>
            <button 
              onClick={clearChat}
              className={cn(
                "p-2.5 rounded-xl transition-all",
                isDarkMode ? "hover:bg-red-900/20 text-slate-500 hover:text-red-400" : "hover:bg-red-50 text-slate-400 hover:text-red-500"
              )}
              title="Clear History"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Key Selection Modal */}
        <AnimatePresence>
          {showKeySelection && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className={cn(
                  "max-w-md w-full p-8 rounded-[32px] shadow-2xl border text-center",
                  isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
                )}
              >
                <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <Settings className="w-8 h-8 text-blue-600" />
                </div>
                <h3 className={cn(
                  "text-xl font-bold mb-4",
                  isDarkMode ? "text-white" : "text-slate-800"
                )}>API Key Required</h3>
                <p className={cn(
                  "text-sm mb-8 leading-relaxed",
                  isDarkMode ? "text-slate-400" : "text-slate-500"
                )}>
                  To generate medical illustrations, you must select a valid Gemini API key from a paid Google Cloud project.
                </p>
                <div className="space-y-3">
                  <button 
                    onClick={handleOpenKeySelection}
                    className="w-full py-4 px-6 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl transition-all shadow-lg shadow-blue-900/20 active:scale-[0.98]"
                  >
                    Select API Key
                  </button>
                  <button 
                    onClick={() => setShowKeySelection(false)}
                    className={cn(
                      "w-full py-4 px-6 font-bold rounded-2xl transition-all active:scale-[0.98]",
                      isDarkMode ? "text-slate-400 hover:bg-slate-800" : "text-slate-500 hover:bg-slate-50"
                    )}
                  >
                    Cancel
                  </button>
                </div>
                <p className="mt-6 text-[10px] text-slate-500 uppercase tracking-widest font-bold">
                  <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="hover:text-blue-500 underline">
                    Learn about Gemini API billing
                  </a>
                </p>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Chat Area */}
        <div className={cn(
          "flex-1 overflow-y-auto px-4 py-8 space-y-8 scroll-smooth custom-scrollbar transition-colors duration-300",
          isDarkMode ? "bg-slate-950" : "bg-white"
        )}>
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center max-w-2xl mx-auto px-4">
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className={cn(
                  "w-32 h-32 rounded-[32px] flex items-center justify-center mb-8 shadow-2xl relative overflow-hidden border-4 transition-all duration-500",
                  isDarkMode ? "bg-slate-800 border-blue-500/30 shadow-blue-900/40" : "bg-gradient-to-br from-blue-500 to-blue-700 border-white shadow-blue-200"
                )}
              >
                <img 
                  src="/dr-vipul.png" 
                  alt="Dr. Vipul Indora" 
                  className="w-full h-full object-cover scale-110" 
                  onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200&h=200" }} 
                />
              </motion.div>
              <motion.h3 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1 }}
                className={cn(
                  "text-3xl font-black mb-4 tracking-tight transition-colors",
                  isDarkMode ? "text-white" : "text-slate-800"
                )}
              >
                Welcome to MAICAT healthcare
              </motion.h3>
              <motion.p 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className={cn(
                  "text-lg mb-10 leading-relaxed font-medium transition-colors",
                  isDarkMode ? "text-slate-400" : "text-slate-500"
                )}
              >
                I am <span className="text-blue-600 font-bold">Dr. Vipul Indora</span>. How can I assist you with your health today?
              </motion.p>
              
              <motion.div 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full"
              >
                {[
                  { title: 'Symptom Analysis', desc: 'Describe what you feel', icon: Stethoscope },
                  { title: 'Report Analysis', desc: 'Upload medical files', icon: FileText },
                  { title: 'Health Advice', desc: 'General wellness tips', icon: Activity },
                  { title: 'Medical Illustration', desc: 'Visual medical concepts', icon: ImageIcon },
                ].map((item, idx) => (
                  <button 
                    key={item.title}
                    onClick={() => setInput(`I want to discuss ${item.title.toLowerCase()}.`)}
                    className="group p-5 bg-white border border-slate-100 rounded-[24px] hover:border-blue-200 hover:bg-blue-50/50 transition-all text-left shadow-sm hover:shadow-md"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-slate-50 group-hover:bg-white rounded-2xl flex items-center justify-center transition-colors">
                        <item.icon className="w-6 h-6 text-slate-400 group-hover:text-blue-600" />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 group-hover:text-blue-700 transition-colors">{item.title}</h4>
                        <p className="text-xs text-slate-400 font-medium">{item.desc}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </motion.div>
            </div>
          )}

          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className={cn(
                  "flex gap-4 max-w-4xl mx-auto group",
                  msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                )}
              >
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-lg transition-transform group-hover:scale-110 overflow-hidden border-2",
                    msg.role === 'user' 
                      ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white border-blue-400/30" 
                      : isDarkMode ? "bg-slate-800 border-blue-500/30 text-blue-400" : "bg-white border-white text-blue-600"
                  )}>
                    {msg.role === 'user' ? <User className="w-6 h-6" /> : <img src="/dr-vipul.png" alt="Dr. Vipul" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200&h=200" }} />}
                  </div>
                <div className={cn(
                  "flex flex-col space-y-2 max-w-[80%]",
                  msg.role === 'user' ? "items-end" : "items-start"
                )}>
                  {msg.imageUrl && (
                    <motion.div 
                      layoutId={`img-${msg.id}`}
                      className={cn(
                        "rounded-[24px] overflow-hidden border-4 shadow-xl mb-2 max-w-md",
                        isDarkMode ? "border-slate-800" : "border-white"
                      )}
                    >
                      <img src={msg.imageUrl} alt="Medical Context" className="w-full h-auto" />
                    </motion.div>
                  )}
                  <div className={cn(
                    "p-5 rounded-[28px] text-[15px] leading-relaxed shadow-sm prose max-w-none transition-colors duration-300",
                    msg.role === 'user' 
                      ? "bg-blue-600 text-white rounded-tr-none prose-invert font-medium" 
                      : isDarkMode 
                        ? "bg-slate-800 border border-slate-700 text-slate-200 rounded-tl-none prose-invert" 
                        : "bg-white border border-slate-100 text-slate-700 rounded-tl-none prose-slate"
                  )}>
                    <ReactMarkdown>
                      {msg.content}
                    </ReactMarkdown>
                  </div>
                  <div className="flex items-center gap-2 px-3">
                    <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">
                      {msg.timestamp instanceof Date ? msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                    {msg.role === 'assistant' && (
                      <div className="flex items-center gap-1">
                        <div className="w-1 h-1 bg-slate-200 rounded-full"></div>
                        <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Verified Expert</span>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          
          {isLoading && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-4 max-w-4xl mx-auto"
            >
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-lg overflow-hidden border-2",
                isDarkMode ? "bg-slate-800 border-blue-500/30" : "bg-white border-white"
              )}>
                <img src="/dr-vipul.png" alt="Dr. Vipul" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200&h=200" }} />
              </div>
              <div className={cn(
                "p-5 rounded-[28px] rounded-tl-none shadow-sm flex items-center gap-3 transition-colors duration-300",
                isDarkMode ? "bg-slate-800 border border-slate-700" : "bg-slate-50 border border-slate-100"
              )}>
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                  <span className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-bounce"></span>
                </div>
                <span className={cn(
                  "text-sm font-bold uppercase tracking-widest transition-colors",
                  isDarkMode ? "text-slate-500" : "text-slate-400"
                )}>Dr. Vipul is analyzing...</span>
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Disclaimer */}
        <AnimatePresence>
          {showDisclaimer && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="mx-4 mb-2 p-3 bg-amber-50 border border-amber-100 rounded-2xl flex items-start gap-3 relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-1 h-full bg-amber-400"></div>
              <Info className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-800 leading-normal pr-8 font-medium">
                <span className="font-bold uppercase tracking-wider">Disclaimer:</span> This AI is for informational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of your physician for any medical condition.
              </p>
              <button 
                onClick={() => setShowDisclaimer(false)}
                className="absolute top-2 right-2 p-1 hover:bg-amber-100 rounded-full transition-colors"
              >
                <X className="w-3.5 h-3.5 text-amber-500" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Input Area */}
        <div className={cn(
          "p-6 border-t transition-colors duration-300",
          isDarkMode ? "bg-slate-950 border-slate-900" : "bg-white border-slate-50"
        )}>
          <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto relative">
            <AnimatePresence>
              {selectedImage && (
                <motion.div 
                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.9 }}
                  className={cn(
                    "absolute bottom-full left-0 mb-6 p-3 rounded-[24px] shadow-2xl flex items-center gap-4 z-50 border transition-colors",
                    isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
                  )}
                >
                  <div className="relative group">
                    <img src={selectedImage} alt="Preview" className="w-16 h-16 rounded-2xl object-cover shadow-md" />
                    <button 
                      type="button"
                      onClick={() => setSelectedImage(null)}
                      className="absolute -top-2 -right-2 p-1.5 bg-red-500 text-white rounded-full shadow-lg hover:bg-red-600 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="pr-4">
                    <p className={cn(
                      "text-xs font-bold transition-colors",
                      isDarkMode ? "text-slate-200" : "text-slate-800"
                    )}>Image Attached</p>
                    <p className="text-[10px] text-slate-400 font-medium">Ready for analysis</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            
            <div className={cn(
              "flex items-end gap-3 rounded-[32px] p-3 border transition-all duration-300",
              isDarkMode 
                ? "bg-slate-900 border-slate-800 focus-within:bg-slate-800 focus-within:border-blue-900 focus-within:ring-4 focus-within:ring-blue-900/20" 
                : "bg-slate-50 border-slate-100 focus-within:bg-white focus-within:border-blue-200 focus-within:ring-4 focus-within:ring-blue-50"
            )}>
              <div className="flex items-center gap-1 pl-1">
                <label className={cn(
                  "p-3 rounded-full cursor-pointer transition-all active:scale-90",
                  isDarkMode ? "hover:bg-slate-700 text-slate-500 hover:text-blue-400" : "hover:bg-white hover:shadow-sm text-slate-400 hover:text-blue-600"
                )}>
                  <ImageIcon className="w-6 h-6" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                <button
                  type="button"
                  onClick={handleGenerateImage}
                  disabled={isLoading || !input.trim()}
                  className={cn(
                    "p-3 rounded-full transition-all active:scale-90 disabled:opacity-30 disabled:hover:bg-transparent flex items-center justify-center",
                    isDarkMode ? "hover:bg-slate-700 text-slate-500 hover:text-blue-400" : "hover:bg-white hover:shadow-sm text-slate-400 hover:text-blue-600"
                  )}
                  title="Generate Illustration"
                >
                  <div className="w-6 h-6 rounded-full border-2 border-current opacity-50" />
                </button>
              </div>
              
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Describe symptoms or ask a medical question..."
                className={cn(
                  "flex-1 bg-transparent border-none focus:ring-0 text-[15px] py-3 px-2 resize-none max-h-40 min-h-[48px] font-medium transition-colors scrollbar-none",
                  isDarkMode ? "text-slate-200 placeholder:text-slate-600" : "text-slate-800 placeholder:text-slate-400"
                )}
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage(e);
                  }
                }}
              />
              
              <button
                type="submit"
                disabled={isLoading || (!input.trim() && !selectedImage)}
                className={cn(
                  "p-4 rounded-full transition-all shadow-lg active:scale-90 shrink-0 disabled:opacity-30",
                  isDarkMode ? "bg-blue-600 text-white hover:bg-blue-500 shadow-blue-900/20" : "bg-blue-600 text-white hover:bg-blue-700 shadow-blue-100"
                )}
              >
                <Send className="w-6 h-6" />
              </button>
            </div>
            <div className="flex items-center justify-center gap-4 mt-4">
              <p className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.2em]">
                Secure Medical Consultation
              </p>
            </div>
          </form>
        </div>
      </main>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #E2E8F0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #CBD5E1;
        }
      `}</style>
    </div>
  );
}
