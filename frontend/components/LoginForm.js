'use client';

import { useState, useEffect } from 'react';

export default function LoginForm() {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isAvailable, setIsAvailable] = useState(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (name.length < 3) {
      setIsAvailable(null);
      return;
    }
    
    setChecking(true);
    const delayDebounceFn = setTimeout(async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
        const res = await fetch(`${apiUrl}/check-name?name=${encodeURIComponent(name)}`);
        const data = await res.json();
        setIsAvailable(data.available);
      } catch (e) {
        setIsAvailable(null);
      }
      setChecking(false);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [name]);

  const handleLogin = async () => {
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    // Use DiceBear pixel-art as fallback since backend requires an avatar
    const avatar = `https://api.dicebear.com/9.x/pixel-art/svg?seed=${encodeURIComponent(name)}`;
    
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
      const res = await fetch(`${apiUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, avatar }),
      });
      if (res.ok) {
        const data = await res.json();
        // Set an HTTP cookie so the Next.js Server Component can instantly read it on load
        document.cookie = `wt_user=${encodeURIComponent(JSON.stringify(data))}; path=/; max-age=31536000`;
        // Keep localStorage synced for client components
        localStorage.setItem('wt_user', JSON.stringify(data));
        
        // Force a reload to cleanly mount the Server Component Dashboard
        window.location.reload();
      } else {
        setError('Login failed.');
      }
    } catch (e) {
      setError('Could not connect to server.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex w-full bg-[#0b0a10]">
      {/* DESKTOP LEFT PANEL */}
      <div className="hidden lg:flex flex-1 flex-col justify-center px-20 relative overflow-hidden bg-gradient-to-br from-[#120F16] to-[#0b0a10] border-r border-[#1B1622]">
        {/* Glow effect */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#FF5B37]/10 rounded-full blur-[120px] pointer-events-none transform translate-x-1/3 -translate-y-1/3"></div>
        
        {/* Logo Top Left */}
        <div className="absolute top-8 left-8 flex items-center cursor-default select-none">
          <span className="text-2xl font-bold tracking-tighter text-white">lumi</span>
        </div>


        {/* Avatars Overlap */}
        <div className="flex -space-x-4 mb-8 relative z-10">
           <img className="w-16 h-16 rounded-full border-4 border-[#120F16] bg-[#2A2333]" src="https://api.dicebear.com/9.x/pixel-art/svg?seed=Aria" alt="Aria" />
           <img className="w-16 h-16 rounded-full border-4 border-[#120F16] bg-[#2A2333]" src="https://api.dicebear.com/9.x/pixel-art/svg?seed=Milo" alt="Milo" />
           <img className="w-16 h-16 rounded-full border-4 border-[#120F16] bg-[#2A2333]" src="https://api.dicebear.com/9.x/pixel-art/svg?seed=Luna" alt="Luna" />
           <div className="w-16 h-16 rounded-full border-4 border-[#120F16] bg-[#FF5B37] flex items-center justify-center text-white font-bold text-sm z-10 shadow-lg">+9k</div>
        </div>

        <h1 className="text-6xl font-extrabold leading-tight mb-6 relative z-10">Go live.<br/>Be seen.</h1>
        <p className="text-[#a09aa6] text-xl max-w-md leading-relaxed relative z-10">
          A dead simple way to broadcast yourself online. Pick a name and start streaming.
        </p>
      </div>

      {/* RIGHT PANEL (Login Form) */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 relative">
        <div className="w-full max-w-md flex flex-col min-h-[80vh] lg:min-h-0">
          {/* Mobile Logo */}
          <div className="flex lg:hidden items-center mb-12 mt-4 cursor-default select-none">
            <span className="text-2xl font-bold tracking-tighter text-white">lumi</span>
          </div>

          {/* Header */}
          <h1 className="text-4xl font-bold leading-tight mb-2">
            <span className="hidden lg:inline">Create your profile</span>
            <span className="lg:hidden whitespace-pre-line">{"Set up\nyour profile"}</span>
          </h1>
          <p className="text-[#a09aa6] mb-10">Pick an avatar and a display name.</p>

          {error && <div className="bg-red-500/20 text-red-400 p-3 rounded-lg mb-6 border border-red-500/30">{error}</div>}

          {/* Mock Avatar Picker */}
          <div className="flex items-center justify-center mb-10">
            <div className="w-32 h-32 rounded-full border-4 border-[#FF5B37] p-1 relative shadow-[0_0_20px_rgba(255,91,55,0.2)] flex-shrink-0 cursor-pointer hover:scale-105 transition-transform">
              <div className="w-full h-full rounded-full bg-[#2A2333] overflow-hidden flex items-center justify-center">
                 <img src={`https://api.dicebear.com/9.x/pixel-art/svg?seed=${name || 'lumi'}`} alt="avatar" className="w-24 h-24" />
              </div>
            </div>
          </div>

          <p className="text-sm text-[#a09aa6] mb-2 hidden lg:block">Display name</p>

          {/* Username Input */}
          <div className="bg-[#1B1622] border border-[#3A2F46] rounded-2xl p-4 flex items-center gap-3 focus-within:border-[#FF5B37] transition-colors mb-6">
            <span className="text-[#6B6178]">@</span>
            <input 
              type="text" 
              className="bg-transparent text-white w-full outline-none placeholder-[#6B6178]"
              placeholder="skylar" 
              value={name} 
              onChange={(e) => setName(e.target.value)} 
              onKeyDown={(e) => e.key === 'Enter' && isAvailable === true && handleLogin()}
            />
            {checking && <span className="text-[#6B6178] text-sm whitespace-nowrap animate-pulse">checking...</span>}
            {!checking && isAvailable === true && <span className="text-[#00D68F] text-sm whitespace-nowrap">✓ available</span>}
            {!checking && isAvailable === false && <span className="text-[#FF3B30] text-sm whitespace-nowrap">✗ taken</span>}
          </div>

          {/* Bottom Button */}
          <div className="mt-auto lg:mt-4 pt-10 lg:pt-0 pb-6 lg:pb-0 w-full">
            <button 
              onClick={handleLogin} 
              disabled={loading || !name.trim() || isAvailable === false || name.length < 3}
              className="w-full bg-[#FF5B37] hover:bg-[#ff7051] disabled:opacity-50 text-white font-bold py-4 rounded-2xl shadow-[0_10px_20px_rgba(255,91,55,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? 'Joining...' : 'Continue'}
              {!loading && (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
