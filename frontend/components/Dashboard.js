'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import StreamList from './StreamList';

export default function Dashboard({ user }) {
  const router = useRouter();
  const [streams, setStreams] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [capabilityError, setCapabilityError] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!('WebTransport' in window)) {
        setCapabilityError('WebTransport is not supported by your browser.');
      }
      if (!('VideoEncoder' in window)) {
        setCapabilityError('WebCodecs (VideoEncoder) is not supported by your browser.');
      }
    }

    fetchStreams();
    const interval = setInterval(fetchStreams, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchStreams = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
      const res = await fetch(`${apiUrl}/streams`);
      if (res.ok) {
        const data = await res.json();
        setStreams(data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const startStream = () => {
    if (!user) return;
    router.push(`/stream/${user.name}`);
  };

  const handleLogout = () => {
    document.cookie = 'wt_user=; path=/; max-age=0';
    localStorage.removeItem('wt_user');
    window.location.reload();
  };

  if (capabilityError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#0b0a10]">
        <div className="bg-red-500/10 border border-red-500/20 p-6 rounded-2xl max-w-md w-full">
          <h2 className="text-red-400 font-bold text-xl mb-2">Browser Not Supported</h2>
          <p className="text-red-300/80">{capabilityError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#0b0a10]">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex flex-col w-64 border-r border-[#1B1622] p-6 h-screen sticky top-0 bg-[#0b0a10] z-20">
        <div className="flex items-center mb-10 cursor-default select-none">
          <span className="text-2xl font-bold tracking-tighter text-white">lumi</span>
        </div>

        <nav className="flex-1 space-y-2">
          <a href="#" className="flex items-center gap-3 bg-[#1B1622] text-[#FF5B37] px-4 py-3 rounded-xl font-bold transition-colors cursor-pointer">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg>
            Discover
          </a>
          <button 
            onClick={startStream}
            className="w-full mt-4 flex items-center justify-center gap-2 bg-[#FF5B37] hover:bg-[#ff7051] text-white px-4 py-3 rounded-xl font-bold shadow-[0_5px_15px_rgba(255,91,55,0.3)] transition-all cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
            Go Live
          </button>
        </nav>

        {/* User Profile Snippet */}
        <div className="mt-auto bg-[#1B1622] rounded-xl p-3 flex items-center gap-3">
          <img src={user.avatar} className="w-10 h-10 rounded-full bg-[#2A2333]" alt="avatar" />
          <div className="overflow-hidden">
            <p className="font-bold text-sm text-white truncate">{user.name}</p>
            <p className="text-[#6B6178] text-xs truncate">@{user.name.toLowerCase()}</p>
          </div>
          <button className="ml-auto text-[#6B6178] hover:text-white cursor-pointer" onClick={handleLogout}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 p-6 md:p-10 pb-28 md:pb-10 overflow-y-auto">
        <div className="flex items-center mb-6 md:hidden cursor-default select-none">
          <span className="text-xl font-bold tracking-tighter text-white">lumi</span>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl text-white font-bold mb-1">Live now</h1>
            <p className="text-[#6B6178] text-sm">{streams.length} people streaming</p>
          </div>
          <div className="bg-[#1B1622] rounded-xl flex items-center px-4 py-2 border border-[#3A2F46] focus-within:border-[#6B6178] transition-colors md:w-64">
            <svg className="w-4 h-4 text-[#6B6178] mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
            <input 
              type="text" 
              placeholder="Search creators..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent text-sm text-white w-full outline-none" 
            />
          </div>
        </div>

        <StreamList streams={streams.filter(s => (s.username || '').toLowerCase().includes(searchQuery.toLowerCase()))} />
      </main>

      {/* MOBILE BOTTOM NAV */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-gradient-to-t from-[#0b0a10] via-[#0b0a10] to-transparent pt-10 pb-6 px-8 z-50 pointer-events-none">
        <div className="flex justify-between items-end pointer-events-auto max-w-sm mx-auto">
          <button className="flex flex-col items-center gap-1 text-white cursor-pointer">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z"></path></svg>
            <span className="text-[10px] font-bold">Home</span>
          </button>
          
          <button 
            onClick={startStream}
            className="w-16 h-16 bg-[#FF5B37] rounded-3xl flex items-center justify-center shadow-[0_10px_25px_rgba(255,91,55,0.5)] transform -translate-y-2 hover:scale-105 transition-transform cursor-pointer"
          >
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
          </button>
          
          <button className="flex flex-col items-center gap-1 text-[#6B6178] cursor-pointer" onClick={handleLogout}>
            <div className="w-6 h-6 rounded-full bg-[#2A2333] overflow-hidden border border-[#3A2F46]">
              <img src={user.avatar} alt="You" />
            </div>
            <span className="text-[10px] font-bold">Log out</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
