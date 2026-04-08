import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Plus, Settings } from 'lucide-react';

export function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col items-center bg-[#0a0a0f]" style={{ paddingBottom: '80px' }}>
      <main className="w-full max-w-4xl px-4 py-8">
        {children}
      </main>

      {/* Floating Bottom Nav for Mobile/Modern look */}
      <nav className="fixed bottom-6 glass-card px-8 py-4 flex items-center justify-around gap-12 shadow-2xl z-50 min-w-[320px]">
        <button 
          onClick={() => navigate('/')} 
          className={`flex flex-col items-center gap-1 transition-all ${location.pathname === '/' ? 'text-accent' : 'text-text-secondary opacity-70 hover:opacity-100'}`}
        >
          <Home size={22} strokeWidth={2.5} />
          <span className="text-[10px] font-bold tracking-tighter">INÍCIO</span>
        </button>
        
        <button 
          onClick={() => navigate('/')} 
          className="bg-accent p-4 rounded-full -mt-14 shadow-[0_8px_25px_rgba(124,77,255,0.5)] hover:scale-110 active:scale-95 text-white flex items-center justify-center border-4 border-[#0a0a0f]"
        >
          <Plus size={32} strokeWidth={3} />
        </button>
        
        <button 
          onClick={() => navigate('/settings')} 
          className="flex flex-col items-center gap-1 text-text-secondary opacity-30 cursor-not-allowed"
        >
          <Settings size={22} strokeWidth={2.5} />
          <span className="text-[10px] font-bold tracking-tighter">CONFIG</span>
        </button>
      </nav>

      <style>{`
        .glass-card {
          background: rgba(20, 20, 30, 0.85);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 24px;
        }
      `}</style>
    </div>
  );
}
