import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

// Utility for formatting text blocks with code copy buttons.
function ResponseFormatter({ content }) {
  if (!content) return null;
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-4">
      {parts.map((part, index) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const codeLines = part.split('\n');
          const lang = codeLines[0].substring(3).trim() || 'text';
          const code = codeLines.slice(1, -1).join('\n');
          return (
            <div key={index} className="bg-surface-container-lowest border border-outline-variant rounded relative group my-4">
               <div className="flex justify-between items-center bg-surface-container px-4 py-2 border-b border-outline-variant">
                   <span className="text-[10px] font-label-md uppercase tracking-widest text-on-surface-variant">{lang}</span>
                   <button 
                       onClick={() => navigator.clipboard.writeText(code)}
                       className="text-[10px] font-label-md uppercase tracking-widest text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1"
                   >
                       <span className="material-symbols-outlined text-[14px]">content_copy</span>
                       Copy
                   </button>
               </div>
              <pre className="p-4 overflow-x-auto">
                <code className="text-sm font-label-md text-primary">{code}</code>
              </pre>
            </div>
          );
        }
        return <p key={index} className="font-body-md text-body-md text-on-surface leading-relaxed whitespace-pre-wrap">{part}</p>;
      })}
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const userName = localStorage.getItem('userName') || 'Admin User';
  
  // States
  const [activeTab, setActiveTab] = useState('workspace');
  const [isLightMode, setIsLightMode] = useState(false);
  const [model1, setModel1] = useState('mistral');
  const [model2, setModel2] = useState('cohere');
  
  // Workspace States
  const [prompt, setPrompt] = useState('');
  const [responses, setResponses] = useState({ modelA: null, modelB: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const chatEndRef = useRef(null);

  // History States
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [editingChatId, setEditingChatId] = useState(null);
  const [editTitleText, setEditTitleText] = useState('');

  // Apply Light Mode
  useEffect(() => {
    if (isLightMode) {
      document.body.classList.add('light');
    } else {
      document.body.classList.remove('light');
    }
  }, [isLightMode]);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (activeTab === 'workspace') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, responses, loading, activeTab]);

  // Fetch History when tab changes
  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    }
  }, [activeTab]);

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
      const response = await fetch(`${baseUrl}/chat/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok) {
        setHistoryList(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('userName');
    navigate('/login');
  };

  const handleDeleteChat = async (e, id) => {
    e.stopPropagation();
    try {
      const token = localStorage.getItem('token');
      const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
      const response = await fetch(`${baseUrl}/chat/history/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        setHistoryList(prev => prev.filter(chat => chat._id !== id));
      }
    } catch (err) {
      console.error("Delete failed", err);
    }
  };

  const handleEditClick = (e, chat) => {
    e.stopPropagation();
    setEditingChatId(chat._id);
    setEditTitleText(chat.title || chat.prompt);
  };

  const handleSaveEdit = async (e, id) => {
    e.stopPropagation();
    if (!editTitleText.trim()) return;
    
    try {
      const token = localStorage.getItem('token');
      const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
      const response = await fetch(`${baseUrl}/chat/history/${id}`, {
        method: 'PUT',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ title: editTitleText })
      });
      if (response.ok) {
        const updatedChat = await response.json();
        setHistoryList(prev => prev.map(chat => chat._id === id ? { ...chat, title: updatedChat.title } : chat));
        setEditingChatId(null);
      }
    } catch (err) {
      console.error("Edit failed", err);
    }
  };

  const handleSendPrompt = async () => {
    if (!prompt.trim()) return;
    setError('');
    setLoading(true);
    
    const userMessage = { role: 'user', content: prompt };
    setChatHistory(prev => [...prev, userMessage]);
    
    const currentPrompt = prompt;
    setPrompt('');
    setResponses({ modelA: null, modelB: null });

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      
      const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
      const response = await fetch(`${baseUrl}/use-graph`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ message: currentPrompt, model1, model2 })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch AI analysis');
      }

      setResponses({ modelA: data.solution_1, modelB: data.solution_2 });
      setChatHistory(prev => [
        ...prev, 
        { role: 'assistant', modelA: data.solution_1, modelB: data.solution_2, judge: data.judge_recommendation, m1: model1, m2: model2 }
      ]);
    } catch (err) {
      setError(err.message || 'Analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadHistoryChat = (chatData) => {
    setChatHistory([
        { role: 'user', content: chatData.prompt },
        { 
            role: 'assistant', 
            modelA: chatData.model_1.response, 
            modelB: chatData.model_2.response, 
            judge: chatData.judge_recommendation,
            m1: chatData.model_1.name,
            m2: chatData.model_2.name
        }
    ]);
    setActiveTab('workspace');
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case 'settings':
        return (
          <div className="flex-grow p-8 max-w-4xl mx-auto w-full">
            <h2 className="font-headline-md text-primary mb-8 tracking-tight">Settings</h2>
            <div className="bg-surface-container-low border border-outline-variant p-6 flex justify-between items-center">
              <div>
                <h3 className="font-body-lg text-primary mb-1">Theme</h3>
                <p className="font-label-md text-on-surface-variant">Toggle between dark mode and light mode.</p>
              </div>
              <button 
                onClick={() => setIsLightMode(!isLightMode)}
                className={`w-14 h-8 rounded-full transition-colors relative flex items-center px-1 ${isLightMode ? 'bg-primary' : 'bg-surface-variant'}`}
              >
                <div className={`w-6 h-6 rounded-full bg-surface transition-transform duration-300 ${isLightMode ? 'translate-x-6' : 'translate-x-0'}`}></div>
              </button>
            </div>
          </div>
        );
      
      case 'models':
        return (
          <div className="flex-grow p-8 max-w-4xl mx-auto w-full">
            <h2 className="font-headline-md text-primary mb-8 tracking-tight">Model Configuration</h2>
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex-1 bg-surface-container-low border border-outline-variant p-6">
                 <h3 className="font-label-md uppercase tracking-widest text-primary mb-4">Model A</h3>
                 <select 
                    value={model1} 
                    onChange={e => setModel1(e.target.value)}
                    className="w-full bg-surface border border-outline-variant text-primary p-3 focus:outline-none focus:border-primary"
                 >
                    <option value="mistral">Mistral (Open-Source)</option>
                    <option value="gemini">Gemini (Google)</option>
                    <option value="cohere">Cohere (Command)</option>
                 </select>
              </div>
              <div className="flex-1 bg-surface-container-low border border-outline-variant p-6">
                 <h3 className="font-label-md uppercase tracking-widest text-primary mb-4">Model B</h3>
                 <select 
                    value={model2} 
                    onChange={e => setModel2(e.target.value)}
                    className="w-full bg-surface border border-outline-variant text-primary p-3 focus:outline-none focus:border-primary"
                 >
                    <option value="mistral">Mistral (Open-Source)</option>
                    <option value="gemini">Gemini (Google)</option>
                    <option value="cohere">Cohere (Command)</option>
                 </select>
              </div>
            </div>
          </div>
        );
      
      case 'history':
        return (
          <div className="flex-grow p-8 max-w-4xl mx-auto w-full">
            <h2 className="font-headline-md text-primary mb-8 tracking-tight">Chat History</h2>
            {historyLoading ? (
              <p className="text-on-surface-variant">Loading history...</p>
            ) : historyList.length === 0 ? (
              <p className="text-on-surface-variant">No history found.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {historyList.map(chat => (
                  <div key={chat._id} onClick={() => loadHistoryChat(chat)} className="bg-surface-container-low border border-outline-variant p-6 cursor-pointer hover:border-primary transition-colors flex flex-col relative group">
                    <div className="absolute top-4 right-4 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                       {editingChatId === chat._id ? (
                          <button onClick={(e) => handleSaveEdit(e, chat._id)} className="text-primary hover:text-primary/80">
                             <span className="material-symbols-outlined text-[18px]">check</span>
                          </button>
                       ) : (
                          <>
                            <button onClick={(e) => handleEditClick(e, chat)} className="text-on-surface-variant hover:text-primary transition-colors">
                                <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>
                            <button onClick={(e) => handleDeleteChat(e, chat._id)} className="text-on-surface-variant hover:text-error transition-colors">
                                <span className="material-symbols-outlined text-[18px]">delete</span>
                            </button>
                          </>
                       )}
                    </div>
                    {editingChatId === chat._id ? (
                        <input 
                           type="text" 
                           className="w-3/4 bg-surface border border-primary text-primary px-3 py-1 mb-2 focus:outline-none"
                           value={editTitleText}
                           onChange={(e) => setEditTitleText(e.target.value)}
                           onClick={(e) => e.stopPropagation()}
                           onKeyDown={(e) => {
                               if (e.key === 'Enter') handleSaveEdit(e, chat._id);
                           }}
                           autoFocus
                        />
                    ) : (
                        <h3 className="font-body-lg text-primary truncate pr-16 mb-2">{chat.title || chat.prompt}</h3>
                    )}
                    <div className="flex gap-4 items-center mt-auto">
                        <span className="font-label-md text-[10px] uppercase tracking-widest bg-surface-container py-1 px-2 text-on-surface-variant">{chat.model_1?.name || 'unknown'}</span>
                        <span className="text-[10px] text-on-surface-variant font-label-md">vs</span>
                        <span className="font-label-md text-[10px] uppercase tracking-widest bg-surface-container py-1 px-2 text-on-surface-variant">{chat.model_2?.name || 'unknown'}</span>
                        <span className="text-[10px] text-on-surface-variant ml-auto">{new Date(chat.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      
      case 'workspace':
      default:
        return (
          <>
            <section className="flex-grow overflow-y-auto w-full no-scrollbar relative">
              {chatHistory.length === 0 && !loading && (
                 <div className="h-full flex flex-col items-center justify-center p-8 opacity-50 absolute inset-0">
                    <span className="material-symbols-outlined text-[48px] mb-4 text-on-surface-variant">model_training</span>
                    <p className="font-body-md text-on-surface-variant max-w-md text-center">
                      Initialize analysis by entering a prompt below. <br/> Models will run concurrently to evaluate architectural logic.
                    </p>
                 </div>
              )}

              <div className="flex flex-col pb-8">
                {chatHistory.map((msg, index) => (
                  <div key={index} className="w-full border-b border-outline-variant/50">
                    {msg.role === 'user' ? (
                      <div className="p-6 md:p-8 max-w-5xl mx-auto flex gap-4 md:gap-8">
                        <div className="w-8 h-8 md:w-10 md:h-10 shrink-0 bg-surface-container flex items-center justify-center border border-outline-variant">
                           <span className="material-symbols-outlined text-sm">person</span>
                        </div>
                        <div className="flex-grow pt-1 md:pt-2">
                           <p className="font-body-md text-primary whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="p-0 max-w-none mx-auto flex flex-col lg:flex-row w-full divide-y lg:divide-y-0 lg:divide-x border-outline-variant/50">
                          {/* Model A Column */}
                          <div className="flex-1 flex flex-col bg-surface-container-lowest">
                            <div className="px-6 py-3 border-b border-outline-variant/50 flex justify-between items-center bg-surface">
                              <div className="flex items-center gap-3">
                                <span className="w-2 h-2 bg-primary"></span>
                                <h2 className="font-label-md text-[10px] uppercase tracking-[0.2em] text-primary font-bold">{msg.m1 || model1}</h2>
                              </div>
                            </div>
                            <div className="p-6 md:p-8 flex-grow">
                              <ResponseFormatter content={msg.modelA} />
                            </div>
                          </div>
                          {/* Model B Column */}
                          <div className="flex-1 flex flex-col bg-surface-container-lowest">
                            <div className="px-6 py-3 border-b border-outline-variant/50 flex justify-between items-center bg-surface">
                              <div className="flex items-center gap-3">
                                <span className="w-2 h-2 border border-primary"></span>
                                <h2 className="font-label-md text-[10px] uppercase tracking-[0.2em] text-primary font-bold">{msg.m2 || model2}</h2>
                              </div>
                            </div>
                            <div className="p-6 md:p-8 flex-grow">
                              <ResponseFormatter content={msg.modelB} />
                            </div>
                          </div>
                        </div>
                        
                        {/* Gemini Judge Section */}
                        {msg.judge && (
                          <div className="p-0 w-full border-t border-outline-variant/50 bg-surface-container-lowest">
                            <div className="px-6 py-3 border-b border-outline-variant/50 flex justify-between items-center bg-surface-container-high">
                              <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-[14px] text-primary">gavel</span>
                                <h2 className="font-label-md text-[10px] uppercase tracking-[0.2em] text-primary font-bold">GEMINI JUDGE</h2>
                              </div>
                              <span className="text-[10px] text-on-surface-variant font-label-md tracking-widest uppercase">Winner: {msg.judge.winner}</span>
                            </div>
                            <div className="p-6 md:p-8 flex flex-col gap-4">
                               <div className="flex items-center gap-8 border-b border-outline-variant/50 pb-4">
                                  <div>
                                    <span className="font-label-md text-[10px] text-on-surface-variant uppercase tracking-widest block mb-1">{msg.m1 || model1} Score</span>
                                    <span className="font-headline-sm text-primary">{msg.judge.solution_1_score}/10</span>
                                  </div>
                                  <div>
                                    <span className="font-label-md text-[10px] text-on-surface-variant uppercase tracking-widest block mb-1">{msg.m2 || model2} Score</span>
                                    <span className="font-headline-sm text-primary">{msg.judge.solution_2_score}/10</span>
                                  </div>
                               </div>
                               <div className="pt-2">
                                 <span className="font-label-md text-[10px] text-on-surface-variant uppercase tracking-widest block mb-2">Reasoning</span>
                                 <p className="font-body-md text-on-surface leading-relaxed text-sm">{msg.judge.reasoning}</p>
                               </div>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
                
                {loading && (
                  <div className="w-full border-b border-outline-variant/50">
                     <div className="p-0 max-w-none mx-auto flex flex-col lg:flex-row w-full divide-y lg:divide-y-0 lg:divide-x border-outline-variant/50 opacity-50">
                        <div className="flex-1 p-8 flex items-center gap-4">
                           <span className="material-symbols-outlined animate-spin text-primary">autorenew</span>
                           <span className="font-label-md text-[10px] uppercase tracking-widest text-on-surface-variant">Processing {model1}...</span>
                        </div>
                        <div className="flex-1 p-8 flex items-center gap-4">
                           <span className="material-symbols-outlined animate-spin text-primary">autorenew</span>
                           <span className="font-label-md text-[10px] uppercase tracking-widest text-on-surface-variant">Processing {model2}...</span>
                        </div>
                     </div>
                  </div>
                )}
                
                <div ref={chatEndRef} />
              </div>
            </section>

            {/* Prompt Entry Area (Floating at bottom) */}
            <footer className="shrink-0 w-full bg-surface-container-lowest/90 backdrop-blur-md border-t border-outline-variant p-4 md:p-6 z-30">
              <div className="max-w-4xl mx-auto flex flex-col gap-4">
                
                {error && (
                  <div className="p-3 bg-error-container text-error text-center font-label-md text-[10px] uppercase tracking-widest border border-error/30">
                    {error}
                  </div>
                )}

                <div className="relative group transition-transform duration-300 focus-within:scale-[1.002]">
                  <textarea 
                    className="w-full bg-surface border border-outline-variant text-primary font-body-md text-body-md p-4 pr-16 focus:border-primary focus:ring-0 transition-all duration-300 resize-none min-h-[80px] max-h-[200px] no-scrollbar placeholder:text-on-surface-variant" 
                    placeholder="Compare structural integrity vs thermal performance..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendPrompt();
                      }
                    }}
                    disabled={loading}
                  ></textarea>
                  <div className="absolute right-4 bottom-4 flex items-center gap-3">
                    <span className="text-[10px] text-on-surface-variant font-label-md uppercase hidden sm:inline-block">ENTER</span>
                    <button 
                      onClick={handleSendPrompt}
                      disabled={loading || !prompt.trim()}
                      className="bg-primary text-surface p-2 flex items-center justify-center hover:opacity-90 transition-opacity active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                        {loading ? 'autorenew' : 'send'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </footer>
          </>
        );
    }
  };

  return (
    <div className="bg-surface-container-lowest text-on-surface min-h-screen flex flex-col font-body-md overflow-hidden">
      
      {/* Sidebar Navigation */}
      <aside className="fixed left-0 top-0 w-64 bg-surface border-r border-outline-variant h-full py-8 px-4 flex-col gap-2 hidden md:flex z-50">
        <div className="mb-12 px-2">
          <h1 className="font-headline-md text-headline-md text-primary tracking-tighter font-semibold uppercase">ARCHITECT</h1>
        </div>
        
        <nav className="flex flex-col gap-1 flex-grow">
          <div 
            onClick={() => setActiveTab('workspace')}
            className={`flex items-center gap-4 p-3 cursor-pointer transition-colors duration-200 border-l-2 ${activeTab === 'workspace' ? 'text-primary font-medium bg-surface-container-high border-primary' : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary border-transparent'}`}
          >
            <span className="material-symbols-outlined text-[20px]" style={activeTab === 'workspace' ? { fontVariationSettings: "'FILL' 1" } : {}}>grid_view</span>
            <span className="font-label-md text-label-md">Workspace</span>
          </div>
          
          <div 
            onClick={() => setActiveTab('models')}
            className={`flex items-center gap-4 p-3 cursor-pointer transition-colors duration-200 border-l-2 ${activeTab === 'models' ? 'text-primary font-medium bg-surface-container-high border-primary' : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary border-transparent'}`}
          >
            <span className="material-symbols-outlined text-[20px]" style={activeTab === 'models' ? { fontVariationSettings: "'FILL' 1" } : {}}>model_training</span>
            <span className="font-label-md text-label-md">Models</span>
          </div>
          
          <div 
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-4 p-3 cursor-pointer transition-colors duration-200 border-l-2 ${activeTab === 'history' ? 'text-primary font-medium bg-surface-container-high border-primary' : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary border-transparent'}`}
          >
            <span className="material-symbols-outlined text-[20px]" style={activeTab === 'history' ? { fontVariationSettings: "'FILL' 1" } : {}}>history</span>
            <span className="font-label-md text-label-md">History</span>
          </div>
          
          <div 
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-4 p-3 cursor-pointer transition-colors duration-200 border-l-2 ${activeTab === 'settings' ? 'text-primary font-medium bg-surface-container-high border-primary' : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary border-transparent'}`}
          >
            <span className="material-symbols-outlined text-[20px]" style={activeTab === 'settings' ? { fontVariationSettings: "'FILL' 1" } : {}}>settings</span>
            <span className="font-label-md text-label-md">Settings</span>
          </div>
        </nav>
        
        <div className="mt-auto border-t border-outline-variant pt-8 px-2">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-surface-container-high flex items-center justify-center border border-outline-variant">
              <span className="material-symbols-outlined text-primary">person</span>
            </div>
            <div>
              <p className="font-label-md text-[12px] text-primary truncate max-w-[150px]">{userName}</p>
              <p className="font-label-md text-[10px] text-on-surface-variant uppercase tracking-widest mt-1">Pro Plan</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Top App Bar */}
      <header className="sticky top-0 bg-surface/90 backdrop-blur-md border-b border-outline-variant flex justify-between items-center h-16 px-6 z-40 md:ml-64">
        <div className="flex items-center gap-4">
          <span className="material-symbols-outlined text-primary cursor-pointer active:scale-95 md:hidden">menu</span>
          <span className="font-headline-sm text-headline-sm text-primary md:hidden uppercase font-semibold">ARCHITECT</span>
          
          <div className="hidden md:flex items-center gap-2">
            <span className="text-on-surface-variant font-label-md text-[10px] uppercase tracking-widest">Workspace</span>
            <span className="text-on-surface-variant font-label-md text-[10px]">/</span>
            <span className="text-primary font-label-md text-[10px] uppercase tracking-widest">{activeTab.toUpperCase()}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <button 
            onClick={handleLogout}
            className="text-on-surface-variant hover:text-primary transition-colors cursor-pointer font-label-md text-label-md uppercase tracking-widest flex items-center gap-2"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="md:ml-64 flex-grow flex flex-col relative h-[calc(100vh-64px)] overflow-y-auto bg-surface-container-lowest">
        {renderTabContent()}
      </main>
    </div>
  );
}
