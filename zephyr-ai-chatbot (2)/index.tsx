
import React, { useState, useRef, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";
import { Message, Role } from './types';

// Use marked from CDN
declare var marked: any;

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

const LoadingScreen = () => (
  <div className="bg-white h-screen flex items-center justify-center font-sans">
    <div className="loading-container">
      <div className="logo-text">Zephyr</div>
      <div className="credit-text">
        <span className="by-text">by</span> <span className="company-text">Quantum coders</span>
      </div>
    </div>
  </div>
);

// The main App component
const App = () => {
  const [showLoadingScreen, setShowLoadingScreen] = useState(true);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: Role.MODEL,
      text: "Hello! I'm Zephyr, your AI assistant. How can I help you today?",
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<null | HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowLoadingScreen(false);
    }, 3000); // Show loading screen for 3 seconds

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
    } else {
      console.warn('Speech Recognition not available');
    }
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (!showLoadingScreen) {
      scrollToBottom();
    }
  }, [messages, showLoadingScreen]);

  const sendMessage = async (messageText: string) => {
    if (!messageText.trim() || loading) return;

    const userMessage: Message = { role: Role.USER, text: messageText.trim() };
    const newMessages = messages[0].text.startsWith("Hello") ? [userMessage] : [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    const lowerCaseInput = messageText.trim().toLowerCase();
    if (/\b(time|date)\b/.test(lowerCaseInput)) {
        const responseText = `The current date and time is: ${new Date().toLocaleString()}`;
        setMessages([...newMessages, { role: Role.MODEL, text: responseText }]);
        setLoading(false);
        return;
    }
    if (/\b(creator|created|made)\b/.test(lowerCaseInput) && !lowerCaseInput.includes("quantum coders")) {
        const responseText = "I was created by Mohammad Rayyan Ali.";
        setMessages([...newMessages, { role: Role.MODEL, text: responseText }]);
        setLoading(false);
        return;
    }
    if (/\b(quantum coders)\b/.test(lowerCaseInput)) {
        const responseText = "Quantum Coders is a group for a science exhibition. They created me as their project. The members are:\n1. Rayyan\n2. Sudhin\n3. Arsh\n4. Rajandeep\n5. Amit";
        setMessages([...newMessages, { role: Role.MODEL, text: responseText }]);
        setLoading(false);
        return;
    }

    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

        const currentTurn = [{ role: Role.USER, parts: [{ text: messageText.trim() }] }];

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: currentTurn,
            config: {
                systemInstruction: "You are Zephyr, a helpful AI chatbot created by Mohammad Rayyan Ali. You can provide the current date and time. Use the provided tools to answer questions about current events and news. Your responses should be formatted in Markdown.",
                tools: [{ googleSearch: {} }],
            },
        });
        
        const responseText = response.text;
        const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        const sources = groundingChunks
            .map(chunk => chunk.web)
            .filter((web): web is { uri: string; title: string; } => !!(web?.uri && web.title));
        
        const modelMessage: Message = { role: Role.MODEL, text: responseText, sources: sources.length > 0 ? sources : undefined };
        setMessages([...newMessages, modelMessage]);

    } catch (error) {
        console.error("Error calling Gemini API:", error);
        const errorMessage: Message = { role: Role.MODEL, text: "Sorry, I'm having trouble connecting. Please try again later." };
        setMessages([...newMessages, errorMessage]);
    } finally {
        setLoading(false);
    }
  };

  const handleMicClick = () => {
    if (loading || !recognitionRef.current) return;

    if (isRecording) {
      recognitionRef.current.stop();
    } else {
      setInput('');
      recognitionRef.current.start();
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };
  
  const renderText = (text: string) => {
    const rawHtml = marked.parse(text);
    return { __html: rawHtml };
  };

  const exampleQuestions = [
    "What's the latest news?",
    "What is Array",
    "Who created you?",
    "Who are Quantum coders?",
  ];

  if (showLoadingScreen) {
    return <LoadingScreen />;
  }

  return (
    <div className="bg-white text-black h-screen flex flex-col font-sans">
      <header className="p-4 border-b border-gray-200 shrink-0">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold">Zephyr</h1>
          <p className="text-sm text-gray-600">by Quantum coders</p>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 flex flex-col bg-gray-100">
        <div className="max-w-4xl mx-auto w-full space-y-6 flex-1">
           {messages.length === 1 && messages[0].role === Role.MODEL && messages[0].text.startsWith("Hello") ? (
             <div className="flex flex-col items-center justify-center h-full text-center">
                <h1 className="text-6xl font-bold text-black mb-6">Zephyr</h1>
                <div className="flex flex-wrap justify-center gap-3 w-full max-w-lg">
                    {exampleQuestions.map((q, i) => (
                        <button 
                          key={i} 
                          onClick={() => sendMessage(q)} 
                          className="px-5 py-2 bg-white border border-gray-200 rounded-full text-sm font-medium hover:bg-gray-200 transition-colors disabled:opacity-50"
                          disabled={loading}
                        >
                            {q}
                        </button>
                    ))}
                </div>
             </div>
           ) : (
            messages.map((msg, index) => (
              <div key={index} className={`flex items-end gap-2 ${msg.role === Role.USER ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-xl p-3 rounded-2xl ${msg.role === Role.USER ? 'bg-black text-white' : 'bg-white text-black'}`}>
                  <div className={`prose prose-sm max-w-none ${msg.role === Role.USER ? 'prose-invert' : ''}`} dangerouslySetInnerHTML={renderText(msg.text)} />
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-gray-300">
                      <h4 className="text-xs font-semibold mb-1 text-gray-700">Sources:</h4>
                      <ul className="list-disc list-inside text-xs space-y-1">
                        {msg.sources.map((source, i) => (
                          <li key={i}>
                            <a href={source.uri} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                              {source.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ))
           )}
          {loading && (
            <div className="flex items-end gap-2 justify-start">
               <div className="max-w-xl p-3 rounded-2xl bg-white text-black">
                <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-gray-500 rounded-full animate-pulse"></div>
                    <div className="w-2 h-2 bg-gray-500 rounded-full animate-pulse [animation-delay:0.2s]"></div>
                    <div className="w-2 h-2 bg-gray-500 rounded-full animate-pulse [animation-delay:0.4s]"></div>
                </div>
               </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      <footer className="p-4 border-t border-gray-200 shrink-0 bg-white">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSend} className="flex items-center gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isRecording ? "Listening..." : "Type your message..."}
                className="w-full p-3 pr-12 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-black transition-shadow"
                disabled={loading || isRecording}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend(e as any);
                  }
                }}
              />
              <button
                type="button"
                onClick={handleMicClick}
                disabled={loading}
                className={`absolute inset-y-0 right-0 flex items-center pr-3 rounded-full text-gray-500 hover:text-black transition-colors ${isRecording ? 'text-red-500' : ''}`}
                aria-label={isRecording ? 'Stop recording' : 'Start recording'}
              >
                {isRecording ? (
                  <svg className="w-6 h-6 animate-pulse" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.486 2 2 6.486 2 12s4.486 10 10 10 10-4.486 10-10S17.514 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z"></path><path d="M12 7c-2.757 0-5 2.243-5 5s2.243 5 5 5 5-2.243 5-5-2.243-5-5-5z"></path></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                    <line x1="12" y1="19" x2="12" y2="22"></line>
                  </svg>
                )}
              </button>
            </div>
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-3 bg-black text-white rounded-full disabled:bg-gray-400 hover:bg-gray-800 transition-colors flex-shrink-0"
              aria-label="Send message"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </form>
        </div>
      </footer>
    </div>
  );
};

// Mount the app
const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
