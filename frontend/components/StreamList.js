'use client';

import { useRouter } from 'next/navigation';

export default function StreamList({ streams }) {
  const router = useRouter();

  if (streams.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[#6B6178]">
        <div className="w-16 h-16 mb-4 rounded-full bg-[#1B1622] flex items-center justify-center">
          <svg className="w-8 h-8 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
        </div>
        <p>No one is streaming right now.</p>
        <p className="text-sm">Be the first to go live!</p>
      </div>
    );
  }

  // Pre-defined colorful gradients
  const gradients = [
    'from-[#c94b4b] to-[#4b134f]', // Red-purple
    'from-[#00b09b] to-[#96c93d]', // Green
    'from-[#8E2DE2] to-[#4A00E0]', // Purple
    'from-[#f12711] to-[#f5af19]', // Orange-yellow
    'from-[#11998e] to-[#38ef7d]', // Emerald
    'from-[#fc4a1a] to-[#f7b733]', // Sun
  ];

  const getGradient = (username) => {
    // simple hash to consistently assign gradient
    let hash = 0;
    for (let i = 0; i < username.length; i++) {
      hash = username.charCodeAt(i) + ((hash << 5) - hash);
    }
    return gradients[Math.abs(hash) % gradients.length];
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6 mt-6">
      {streams.map((stream) => (
        <div 
          key={stream.id} 
          onClick={() => router.push(`/stream/${stream.username}`)}
          className={`relative aspect-[3/4] md:aspect-square rounded-3xl overflow-hidden cursor-pointer group shadow-lg transition-transform hover:-translate-y-1`}
        >
          {/* Gradient Background */}
          <div className={`absolute inset-0 bg-gradient-to-br ${getGradient(stream.username)} opacity-90 group-hover:opacity-100 transition-opacity`}></div>
          
          {/* Inner Content */}
          <div className="absolute inset-0 p-4 flex flex-col">
            
            {/* Top Bar */}
            <div className="flex justify-between items-start">
              <div className="bg-[#FF3B30] text-white text-[10px] font-bold px-2 py-1 rounded flex items-center gap-1">
                <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"></div>
                LIVE
              </div>
            </div>

            {/* Avatar Center */}
            <div className="flex-1 flex items-center justify-center">
              <div className="w-24 h-24 md:w-28 md:h-28 rounded-full bg-white/10 backdrop-blur-sm p-2 shadow-2xl">
                <img src={stream.avatar} alt={stream.username} className="w-full h-full rounded-full object-cover" />
              </div>
            </div>

            {/* Bottom Info */}
            <div className="mt-auto">
              <h3 className="text-white font-bold text-lg leading-tight flex items-center gap-1">
                {stream.username}
                <span className="text-[#FFD700]">✨</span>
              </h3>
              <p className="text-white/80 text-xs md:text-sm truncate">
                Just chatting
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
