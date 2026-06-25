'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Broadcaster from '../../../components/Broadcaster';
import Viewer from '../../../components/Viewer';

export default function StreamPage() {
  const router = useRouter();
  const params = useParams();
  const [targetUser, setTargetUser] = useState(null);
  const [supportsFullScreen, setSupportsFullScreen] = useState(false);

  const [currentUser, setCurrentUser] = useState(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [error, setError] = useState('');
  const [showShareModal, setShowShareModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  useEffect(() => {
    if (params?.username) {
      setTargetUser(decodeURIComponent(params.username));
    }
    // Check for fullscreen API support
    setSupportsFullScreen(
      document.fullscreenEnabled ||
      document.webkitFullscreenEnabled ||
      document.mozFullScreenEnabled ||
      document.msFullscreenEnabled
    );
  }, [params?.username]);

  useEffect(() => {
    const getCookieUser = () => {
      const match = document.cookie.match(/(?:^|; )wt_user=([^;]*)/);
      if (match && match[1]) {
        try { return JSON.parse(decodeURIComponent(match[1])); } catch(e) {}
      }
      return null;
    };

    let parsed = null;
    const storedUser = localStorage.getItem('wt_user');
    if (storedUser) {
      parsed = JSON.parse(storedUser);
    } else {
      parsed = getCookieUser();
    }

    if (parsed) {
      setCurrentUser(parsed);
      if (parsed.name === targetUser) {
        setIsBroadcasting(true);
      }
    } else if (targetUser !== null) {
      router.push('/');
    }
  }, [targetUser, router]);

  if (!currentUser || !targetUser) return null;

  // Derive gradient based on username for consistent styling
  const getGradient = (username) => {
    let hash = 0;
    for (let i = 0; i < username.length; i++) {
      hash = username.charCodeAt(i) + ((hash << 5) - hash);
    }
    const gradients = [
      'from-[#c94b4b] to-[#4b134f]',
      'from-[#00b09b] to-[#96c93d]',
      'from-[#8E2DE2] to-[#4A00E0]',
      'from-[#f12711] to-[#f5af19]',
      'from-[#11998e] to-[#38ef7d]',
      'from-[#fc4a1a] to-[#f7b733]',
    ];
    return gradients[Math.abs(hash) % gradients.length];
  };

  return (
    <div className={`relative h-screen w-full overflow-hidden bg-gradient-to-b ${getGradient(targetUser)}`}>
      {/* Absolute positioning for the video container to sit behind UI */}
      <div className="absolute inset-0 flex items-center justify-center">
        {isBroadcasting ? (
          <Broadcaster username={targetUser} />
        ) : (
          <Viewer username={targetUser} />
        )}
      </div>

      {/* FLOATING TOP BAR */}
      <div className="absolute top-0 left-0 right-0 p-4 md:p-6 flex justify-between items-start pointer-events-none z-10">
        <div className="flex items-center gap-3">
          {/* Broadcaster Info Panel with Share and Live */}
          <div className="bg-[#1B1622]/80 backdrop-blur-md rounded-full pr-2 pl-2 py-2 flex items-center gap-2 md:gap-3 pointer-events-auto border border-white/5 shadow-xl">
            <div className="w-10 h-10 rounded-full bg-white/10 p-0.5 shrink-0">
               <img src={`https://api.dicebear.com/9.x/pixel-art/svg?seed=${targetUser}`} className="w-full h-full rounded-full object-cover bg-[#2A2333]" alt="avatar" />
            </div>
            <div className="mr-1 md:mr-2 shrink-0">
              <h2 className="text-white font-bold text-sm leading-tight flex items-center gap-1">
                {targetUser}
                <span className="text-[#FFD700]">✨</span>
              </h2>
              <p className="text-white/60 text-[10px]">Just chatting</p>
            </div>

            <div className="bg-[#FF3B30] text-white text-[10px] md:text-xs font-bold px-2 md:px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-[0_0_15px_rgba(255,59,48,0.5)] shrink-0">
              <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"></div>
              LIVE
            </div>
            
            <button 
              onClick={() => setShowShareModal(true)}
              className="bg-[#2A2333] hover:bg-[#3A2F46] text-white p-2 md:px-4 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0 border border-[#3A2F46]"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-5.368m0 5.368l5.662 3.397m-5.662-3.397l5.662-3.397m-5.662 3.397l5.662 3.397m0 0a3 3 0 105.368-3.397 3 3 0 00-5.368 3.397zm0-10.736a3 3 0 105.368-3.397 3 3 0 00-5.368 3.397z"></path></svg>
              <span className="hidden md:inline">Share</span>
            </button>
          </div>
        </div>

        <div className="flex gap-2 pointer-events-auto">
          <button onClick={() => router.push('/')} className="w-10 h-10 rounded-full bg-[#1B1622]/80 backdrop-blur-md text-white flex items-center justify-center hover:bg-[#FF3B30] hover:text-white transition-colors border border-white/5 cursor-pointer">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>
      </div>

      {/* FLOATING BOTTOM BAR */}
      <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 bg-gradient-to-t from-black/60 to-transparent pointer-events-none z-10 flex justify-between items-end pb-8">
        <div></div>
        <div className="flex items-center gap-3 pointer-events-auto">
          {supportsFullScreen && (
            <button 
              onClick={toggleFullScreen}
              className="w-10 h-10 rounded-full bg-[#1B1622]/80 backdrop-blur-md text-white flex items-center justify-center hover:bg-[#2A2333] transition-colors border border-white/5 cursor-pointer shadow-xl"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"></path></svg>
            </button>
          )}
        </div>
      </div>

      {/* CUSTOM SHARE MODAL */}
      {showShareModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-auto p-4">
          <div className="bg-[#1B1622] border border-[#3A2F46] rounded-2xl p-6 w-full max-w-sm shadow-2xl relative">
            <button 
              onClick={() => { setShowShareModal(false); setCopied(false); }}
              className="absolute top-4 right-4 text-[#a09aa6] hover:text-white cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
            <h3 className="text-xl font-bold text-white mb-2">Share this stream</h3>
            <p className="text-sm text-[#a09aa6] mb-4">Invite your friends to watch {targetUser} live!</p>
            
            <div className="bg-[#120F16] border border-[#3A2F46] rounded-xl p-3 flex justify-between items-center gap-2">
              <span className="text-sm text-[#a09aa6] truncate flex-1">{window.location.href}</span>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="bg-[#FF5B37] hover:bg-[#ff7051] text-white px-3 py-1.5 rounded-lg text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
