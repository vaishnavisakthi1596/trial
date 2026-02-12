
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AppState, Language, HistoryItem, ScanResponse, CommunityPost, CreativeProject } from './types.ts';
import { translations } from './translations.ts';
import { GeminiService } from './services/geminiService.ts';
import EcoAvatar from './components/EcoAvatar.tsx';

// ------------------- MOCK DATA -------------------
const MOCK_COMMUNITY: CommunityPost[] = [
  { id: '1', user: 'GreenLife', title: 'Plastic Bottle Vertical Garden', likes: 124, category: 'Plastic' },
  { id: '2', user: 'ReuseKing', title: 'Cardboard Play Castle', likes: 89, category: 'Decor' },
  { id: '3', user: 'EcoArt', title: 'Metal Can Desk Organizer', likes: 56, category: 'Metal' },
  { id: '4', user: 'PaperLover', title: 'Origami Swan from Junk Mail', likes: 210, category: 'Paper' }
];

// ------------------- MAIN APP -------------------
const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.SPLASH);
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem('lang') as Language) || 'en');
  const [history, setHistory] = useState<HistoryItem[]>(() => JSON.parse(localStorage.getItem('history') || '[]'));
  const [currentScan, setCurrentScan] = useState<ScanResponse | null>(null);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [videos, setVideos] = useState<string[]>([]);
  const [avatarMsg, setAvatarMsg] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [communityFilter, setCommunityFilter] = useState("All");
  const [isListening, setIsListening] = useState(false);

  const gemini = useRef(new GeminiService());
  const t = translations[lang];
  const audioContextRef = useRef<AudioContext | null>(null);

  // Initial Splash Delay
  useEffect(() => {
    const timer = setTimeout(() => {
      setState(AppState.DASHBOARD);
      setAvatarMsg(t.welcome);
    }, 2500);
    return () => clearTimeout(timer);
  }, [t.welcome]);

  // Save history to localStorage
  useEffect(() => {
    localStorage.setItem('history', JSON.stringify(history));
  }, [history]);

  // ------------------- YOUTUBE HELPER -------------------
  const getYoutubeVideos = (object: string, material: string) => {
    return [
      `https://www.youtube.com/results?search_query=plastic+bottle+reuse+diy`,
      `https://www.youtube.com/results?search_query=cardboard+diy+craft`,
      `https://www.youtube.com/results?search_query=glass+bottle+reuse+ideas`
    ];
  };

  // ------------------- VOICE OUTPUT (Gemini TTS) -------------------
  const playVoice = async (text: string) => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const buffer = await gemini.current.speak(text, lang);
      const source = audioContextRef.current.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContextRef.current.destination);
      source.start();
    } catch (e) {
      console.error("TTS failed, falling back to Web Speech API", e);
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'en' ? 'en-US' : 'ta-IN';
      window.speechSynthesis.speak(utter);
    }
  };

  // ------------------- VOICE INPUT (STT) -------------------
  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice recognition not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang === 'en' ? 'en-US' : 'ta-IN';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      setAvatarMsg(t.listening);
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setIsListening(false);
      setIsBusy(true);
      setAvatarMsg(t.loading);
      
      try {
        const responseText = await gemini.current.voiceChat(transcript, lang);
        setAvatarMsg(responseText);
        playVoice(responseText);
      } catch (e) {
        setAvatarMsg("I couldn't understand that. Please try again.");
      } finally {
        setIsBusy(false);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      setAvatarMsg(t.welcome);
    };

    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  // ------------------- SCAN FUNCTION -------------------
  const handleScan = async (base64: string) => {
    setIsBusy(true);
    setAvatarMsg(t.loading);
    setUploadedImage(base64);

    try {
      const result = await gemini.current.scanProduct(base64.split(',')[1], lang);
      setCurrentScan(result);

      const vids = getYoutubeVideos(result.objectIdentified, result.material);
      setVideos(vids);

      setState(AppState.RESULT);
      setAvatarMsg(result.reason);
      playVoice(result.reason);
    } catch (e) {
      alert("Scan failed. Please try a clearer image.");
    } finally {
      setIsBusy(false);
    }
  };

  const saveToHistory = () => {
    if (!currentScan) return;
    const newItem: HistoryItem = {
      id: Date.now().toString(),
      product: currentScan.objectIdentified,
      idea: currentScan.reason,
      reusable: currentScan.reuseType === 'reusable_creative' || currentScan.reuseType === 'reusable_utility',
      date: new Date().toLocaleDateString()
    };
    setHistory([newItem, ...history]);
    alert(t.save + " successful!");
  };

  const handleManualReuse = async () => {
    if (!manualInput.trim()) return;
    setIsBusy(true);
    setAvatarMsg(t.loading);
    try {
      const result = await gemini.current.getReuseIdea(manualInput, lang);
      setAvatarMsg(result.idea);
      playVoice(result.idea);
    } catch (e) {
      setAvatarMsg("Failed to find ideas.");
    } finally {
      setIsBusy(false);
    }
  };

  // ------------------- UI SCREENS -------------------

  if (state === AppState.SPLASH) {
    return (
      <div className="h-screen flex items-center justify-center bg-white flex-col gap-4">
        <EcoAvatar message={t.tagline} isThinking={true} />
        <h1 className="text-2xl font-bold text-emerald-600 animate-pulse">EcoGuide AI</h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 max-w-md mx-auto relative pb-20">
      
      {/* HEADER */}
      <div className="p-4 flex items-center justify-between sticky top-0 bg-slate-50/80 backdrop-blur-md z-40">
        <button 
          onClick={() => {
            if (state === AppState.DASHBOARD) {
              setLang(lang === 'en' ? 'ta' : 'en');
            } else {
              setState(AppState.DASHBOARD);
              setAvatarMsg(t.welcome);
              setUploadedImage(null);
            }
          }}
          className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-emerald-600"
        >
          <i className={`fas ${state === AppState.DASHBOARD ? 'fa-language' : 'fa-chevron-left'}`}></i>
        </button>
        <span className="font-bold text-slate-800">EcoGuide</span>
        <button onClick={() => setState(AppState.HISTORY)} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-600">
          <i className="fas fa-history"></i>
        </button>
      </div>

      <div className="p-4 space-y-6">
        <EcoAvatar message={avatarMsg} isThinking={isBusy || isListening} />

        {state === AppState.DASHBOARD && (
          <div className="grid grid-cols-2 gap-4">
            <button 
              onClick={() => setState(AppState.SCAN)}
              className="col-span-2 p-8 bg-emerald-600 text-white rounded-3xl shadow-lg shadow-emerald-200 flex flex-col items-center gap-3 active:scale-95 transition-transform"
            >
              <i className="fas fa-camera text-3xl"></i>
              <span className="font-bold text-lg">{t.scanProduct}</span>
            </button>

            <button 
              onClick={() => setState(AppState.REUSE_IDEAS)}
              className="p-6 bg-violet-600 text-white rounded-3xl shadow-lg shadow-violet-100 flex flex-col items-center gap-2 active:scale-95 transition-transform"
            >
              <i className="fas fa-lightbulb text-2xl"></i>
              <span className="font-semibold text-sm">{t.reuseIdeas}</span>
            </button>

            <button 
              onClick={() => setState(AppState.CREATIVE_MODE)}
              className="p-6 bg-amber-500 text-white rounded-3xl shadow-lg shadow-amber-100 flex flex-col items-center gap-2 active:scale-95 transition-transform"
            >
              <i className="fas fa-scissors text-2xl"></i>
              <span className="font-semibold text-sm">{t.origami}</span>
            </button>

            <button 
              onClick={() => setState(AppState.COMMUNITY)}
              className="p-6 bg-blue-600 text-white rounded-3xl shadow-lg shadow-blue-100 flex flex-col items-center gap-2 active:scale-95 transition-transform"
            >
              <i className="fas fa-users text-2xl"></i>
              <span className="font-semibold text-sm">{t.community}</span>
            </button>
          </div>
        )}

        {state === AppState.CREATIVE_MODE && (
           <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
             <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
               <h2 className="text-xl font-bold text-slate-800">Origami & DIY Guide</h2>
               <p className="text-slate-500 text-sm">Upload a photo of a bottle, cardboard, or paper to see exactly where to cut and fold for creative projects.</p>
               
               <label className="w-full h-40 border-4 border-dashed border-amber-200 rounded-3xl flex flex-col items-center justify-center gap-3 cursor-pointer hover:bg-amber-50 transition-colors">
                 <i className="fas fa-camera-retro text-amber-500 text-4xl"></i>
                 <span className="font-black text-amber-700 uppercase tracking-widest text-xs">Start DIY Guide</span>
                 <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = () => handleScan(reader.result as string);
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
               </label>
             </div>
             
             <div className="grid grid-cols-2 gap-3">
               <div className="bg-white p-4 rounded-2xl border border-slate-100 flex flex-col items-center text-center">
                 <i className="fas fa-bottle-water text-emerald-500 mb-2"></i>
                 <span className="text-[10px] font-bold text-slate-600">Bottle Planters</span>
               </div>
               <div className="bg-white p-4 rounded-2xl border border-slate-100 flex flex-col items-center text-center">
                 <i className="fas fa-scroll text-violet-500 mb-2"></i>
                 <span className="text-[10px] font-bold text-slate-600">Paper Origami</span>
               </div>
             </div>
           </div>
        )}

        {state === AppState.SCAN && (
          <div className="space-y-6">
            <div className="aspect-square bg-slate-200 rounded-3xl relative overflow-hidden flex items-center justify-center border-4 border-dashed border-slate-300">
              <i className="fas fa-camera text-slate-400 text-5xl"></i>
              {/* Origami Overlay Placeholder */}
              {(currentScan?.material?.toLowerCase().includes("cardboard") || currentScan?.material?.toLowerCase().includes("paper")) ? (
                <div className="absolute inset-0 pointer-events-none border-4 border-dashed border-emerald-400 m-4 rounded-lg flex items-center justify-center bg-emerald-400/10">
                   <p className="text-emerald-700 font-black text-xl bg-white/80 px-4 py-2 rounded-xl">Cut & Fold Guide</p>
                </div>
              ) : (
                <div className="absolute inset-0 pointer-events-none border-2 border-emerald-400/50 m-8 rounded-lg flex flex-col items-center justify-center">
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-emerald-500 text-white px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">Guide</div>
                  <div className="w-full h-px bg-emerald-400/30 border-t border-dashed border-emerald-400"></div>
                  <div className="h-full w-px bg-emerald-400/30 border-l border-dashed border-emerald-400"></div>
                  <p className="text-emerald-600/50 text-[10px] font-bold mt-2">ALIGNS WITH EDGES</p>
                </div>
              )}
            </div>
            
            <div className="flex flex-col gap-4">
              <label className="w-full py-4 bg-emerald-600 text-white rounded-2xl flex items-center justify-center gap-2 font-bold cursor-pointer hover:bg-emerald-700 active:scale-95 transition-all">
                <i className="fas fa-upload"></i> {t.capture}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => handleScan(reader.result as string);
                      reader.readAsDataURL(file);
                    }
                  }}
                />
              </label>
              <button 
                onClick={() => setState(AppState.DASHBOARD)}
                className="w-full py-4 bg-white text-slate-600 rounded-2xl border border-slate-200 font-bold"
              >
                {t.back}
              </button>
            </div>
          </div>
        )}

        {state === AppState.RESULT && currentScan && (
          <div className="space-y-6 animate-in slide-in-from-bottom-4 fade-in duration-500">
            <div className="bg-white p-6 rounded-[2.5rem] shadow-xl shadow-slate-200/60 space-y-4">
              
              {/* IMAGE PREVIEW WITH DOTTED OVERLAY */}
              <div className="relative w-full aspect-video bg-slate-100 rounded-2xl overflow-hidden border border-slate-100 shadow-inner">
                {uploadedImage ? (
                  <img src={uploadedImage} alt="Uploaded" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400"><i className="fas fa-image text-4xl"></i></div>
                )}
                
                {/* DOTTED OVERLAY FOR BOTTLES */}
                {(currentScan.objectIdentified.toLowerCase().includes("bottle") || currentScan.material.toLowerCase().includes("plastic")) && (
                  <div className="absolute inset-0 pointer-events-none flex flex-col justify-center px-8">
                     <div className="w-full border-t-4 border-dashed border-amber-400 animate-pulse"></div>
                     <span className="text-[10px] font-black text-amber-500 bg-white/90 self-start px-2 py-0.5 mt-1 rounded shadow-sm">CUT HERE FOR PLANTER</span>
                  </div>
                )}

                {/* DOTTED OVERLAY FOR PAPER/CARDBOARD */}
                {(currentScan.material.toLowerCase().includes("paper") || currentScan.material.toLowerCase().includes("cardboard")) && (
                  <div className="absolute inset-0 pointer-events-none grid grid-cols-2 grid-rows-2 p-4">
                     <div className="border-r-2 border-b-2 border-dashed border-emerald-400 opacity-60"></div>
                     <div className="border-b-2 border-dashed border-emerald-400 opacity-60"></div>
                     <div className="border-r-2 border-dashed border-emerald-400 opacity-60"></div>
                     <div className="flex items-center justify-center">
                        <span className="text-[8px] font-black text-emerald-600 bg-white/90 px-2 py-1 rounded shadow-sm">FOLD ALONG LINES</span>
                     </div>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-2xl font-black text-slate-800">{currentScan.objectIdentified}</h2>
                  <p className="text-emerald-600 font-bold tracking-wide uppercase text-xs">{currentScan.material}</p>
                </div>
                <div className={`px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-widest ${
                  (currentScan.reuseType === "reusable_creative" || currentScan.reuseType === "reusable_utility") 
                    ? 'bg-emerald-100 text-emerald-700' 
                    : 'bg-orange-100 text-orange-700'
                }`}>
                  {t[currentScan.reuseType === 'reusable_creative' || currentScan.reuseType === 'reusable_utility' ? 'reusable' : 'notReusable']}
                </div>
              </div>

              {currentScan.material.toLowerCase().includes("plastic") && (
                <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex gap-3">
                  <i className="fas fa-exclamation-triangle text-amber-500 mt-1"></i>
                  <p className="text-amber-800 text-sm leading-relaxed">
                    ⚠ This plastic may take <span className="font-bold">{currentScan.decompositionYears}+ years</span> to decompose and harms environment.
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <i className="fas fa-leaf text-emerald-500"></i> Environmental Impact
                </h4>
                <p className="text-slate-600 text-sm leading-relaxed">{currentScan.impact}</p>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h4 className="font-bold text-slate-800 text-sm mb-3">DIY Tutorials</h4>
                <div className="grid grid-cols-1 gap-2">
                  {videos.map((v, i) => (
                    <a key={i} href={v} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">
                      <div className="w-8 h-8 bg-red-100 text-red-600 rounded-lg flex items-center justify-center">
                        <i className="fab fa-youtube"></i>
                      </div>
                      <span className="text-xs font-bold text-slate-700">
                        {i === 0 ? "Plastic Bottle Reuse DIY" : i === 1 ? "Cardboard DIY Craft" : "Glass Bottle Reuse Ideas"}
                      </span>
                      <i className="fas fa-external-link-alt ml-auto text-slate-300 text-[10px]"></i>
                    </a>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button 
                  onClick={saveToHistory}
                  className="flex-1 py-4 bg-slate-800 text-white rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-95 transition-all"
                >
                  <i className="fas fa-save"></i> {t.save}
                </button>
                <button 
                  onClick={() => setState(AppState.DASHBOARD)}
                  className="w-16 h-14 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-2xl flex items-center justify-center"
                >
                  <i className="fas fa-home"></i>
                </button>
              </div>
            </div>
          </div>
        )}

        {state === AppState.REUSE_IDEAS && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl shadow-lg border border-slate-100 space-y-4">
              <h3 className="font-bold text-slate-800">{t.reuseIdeas}</h3>
              <div className="flex flex-col gap-3">
                <div className="relative flex items-center bg-slate-50 rounded-2xl border border-slate-100">
                  <input 
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Enter product name to get DIY ideas"
                    className="flex-1 p-3 bg-transparent outline-none text-black placeholder-gray-400 font-semibold"
                  />
                  <button 
                    onClick={handleManualReuse}
                    className="w-10 h-10 bg-emerald-600 text-white rounded-xl mr-2 flex items-center justify-center"
                  >
                    <i className="fas fa-search"></i>
                  </button>
                </div>
                
                <div className="relative">
                  <label className="w-full py-3 bg-white text-emerald-600 border-2 border-emerald-600 border-dashed rounded-2xl flex items-center justify-center gap-2 font-bold cursor-pointer hover:bg-emerald-50 transition-all">
                    <i className="fas fa-camera"></i> Scan Image for Ideas
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onloadend = () => handleScan(reader.result as string);
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {state === AppState.COMMUNITY && (
          <div className="space-y-6">
            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
              {["All", "Plastic", "Paper", "Metal", "Decor"].map(cat => (
                <button 
                  key={cat}
                  onClick={() => setCommunityFilter(cat)}
                  className={`px-5 py-2 rounded-full font-bold text-sm whitespace-nowrap transition-all ${
                    communityFilter === cat ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-500 border border-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4">
              {MOCK_COMMUNITY
                .filter(p => communityFilter === 'All' || p.category === communityFilter)
                .map(post => (
                <div key={post.id} className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
                  <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400">
                    <i className="fas fa-image"></i>
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-slate-800 text-sm">{post.title}</h4>
                    <p className="text-xs text-slate-500">by @{post.user}</p>
                    <div className="flex items-center gap-4 mt-1">
                      <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{post.category}</span>
                      <span className="text-[10px] text-slate-400"><i className="fas fa-heart text-red-400 mr-1"></i> {post.likes}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {state === AppState.HISTORY && (
          <div className="space-y-4">
            <h3 className="font-bold text-slate-800 text-lg px-2">{t.history}</h3>
            {history.length === 0 ? (
              <div className="text-center py-12 text-slate-400">No items saved yet.</div>
            ) : (
              history.map(item => (
                <div key={item.id} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-800">{item.product}</span>
                    <span className="text-[10px] text-slate-400 font-medium uppercase">{item.date}</span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2">{item.idea}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* BOTTOM NAV / VOICE BUTTON */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-6 px-8 py-4 bg-white/90 backdrop-blur-xl rounded-full shadow-2xl shadow-slate-300/50 border border-white/50 z-50">
        <button onClick={() => setState(AppState.DASHBOARD)} className={`text-xl ${state === AppState.DASHBOARD ? 'text-emerald-600' : 'text-slate-400'}`}>
          <i className="fas fa-home"></i>
        </button>
        
        <button 
          onClick={startListening}
          className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-xl transition-all active:scale-90 ${
            isListening ? 'bg-red-500 animate-pulse' : 'bg-emerald-600 shadow-emerald-200'
          }`}
        >
          <i className={`fas ${isListening ? 'fa-stop' : 'fa-microphone'} text-xl`}></i>
        </button>

        <button onClick={() => setState(AppState.COMMUNITY)} className={`text-xl ${state === AppState.COMMUNITY ? 'text-emerald-600' : 'text-slate-400'}`}>
          <i className="fas fa-users"></i>
        </button>
      </div>

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
};

export default App;
