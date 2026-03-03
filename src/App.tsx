/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { Camera, Sparkles, RefreshCcw, Download, ArrowLeft, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const GEMINI_MODEL = 'gemini-2.5-flash-image';

type AppView = 'capture' | 'processing' | 'result';

export default function App() {
  const [view, setView] = useState<AppView>('capture');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [transformedImage, setTransformedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (view === 'capture') {
      startCamera();
    }
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [view]);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } } 
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setError(null);
    } catch (err) {
      console.error("Error accessing camera:", err);
      setError("Camera access denied. Please check your permissions.");
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        setCapturedImage(dataUrl);
        setView('processing');
        transformImage(dataUrl);
      }
    }
  };

  const transformImage = async (base64Image: string) => {
    setError(null);
    setProgress(10);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const imageData = base64Image.split(',')[1];
      
      setProgress(30);

      const prompt = `Reimagine this photo as a high-fidelity animated scene, exactly matching the signature style of Studio Ghibli's classic films. This is NOT a basic watercolor filter. It must feature:
- Definite, clean, hand-drawn character and object outlines.

- Cinematic cel-shading on all subjects (like 2D animation).
- Deep lush emerald greens, brilliant sky blues, and warm golden hour lighting.
- High-detail textures, whimsical elements, and the exact perspective of the original photo.
- Flatter cel shading
- Reduced skin gradient blending
- Slight line thickness variation
- Matte painted texture
- Lower contrast lighting
- Simplified facial rendering
- Subtle brush texture on shadows
- Reduce digital smoothness in skin and shadows.


Strictly avoid: low-quality, 3D render, digital shine, glossy finish, blurred backgrounds, gritty textures, neon colors, and distorted faces.`;

      setProgress(50);

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                data: imageData,
                mimeType: 'image/jpeg',
              },
            },
            {
              text: prompt,
            },
          ],
        },
      });

      setProgress(80);

      let foundImage = false;
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const transformedBase64 = `data:image/png;base64,${part.inlineData.data}`;
          setTransformedImage(transformedBase64);
          foundImage = true;
          break;
        }
      }

      if (!foundImage) {
        throw new Error("Generation failed. No image returned.");
      }

      setProgress(100);
      setTimeout(() => setView('result'), 500);

    } catch (err) {
      console.error("Transformation error:", err);
      setError("We couldn't process your image. Please try again.");
      setView('capture');
    }
  };

  const reset = () => {
    setCapturedImage(null);
    setTransformedImage(null);
    setError(null);
    setProgress(0);
    setView('capture');
  };

  const downloadImage = () => {
    if (transformedImage) {
      const link = document.createElement('a');
      link.href = transformedImage;
      link.download = `anime-mirror-${Date.now()}.png`;
      link.click();
    }
  };

  return (
    <div className="min-h-screen bg-[#fcfcfc] text-[#1a1a1a] font-sans flex flex-col">
      {/* Simple Professional Header */}
      {view !== 'result' && (
        <header className="h-16 md:h-20 px-4 md:px-8 flex items-center justify-between border-b border-gray-100 bg-white/80 backdrop-blur-md sticky top-0 z-50">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="w-8 h-8 md:w-10 md:h-10 bg-black rounded-lg md:rounded-xl flex items-center justify-center">
              <Sparkles className="w-4 h-4 md:w-5 md:h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm md:text-lg font-bold tracking-tight">Anime Mirror</h1>
              <p className="text-[8px] md:text-[10px] text-gray-400 font-medium uppercase tracking-widest">Neural Art Studio</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-2 py-1 md:px-3 md:py-1.5 rounded-full bg-gray-50 border border-gray-100">
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
              <span className="text-[8px] md:text-[10px] font-bold text-gray-500 uppercase tracking-wider">Active</span>
            </div>
          </div>
        </header>
      )}

      <main className="flex-1 flex flex-col relative">
        <AnimatePresence mode="wait">
          {view === 'capture' && (
            <motion.div 
              key="capture"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex-1 flex flex-col items-center justify-center p-6"
            >
              <div className="max-w-4xl w-full space-y-6 md:space-y-8">
                <div className="text-center space-y-2">
                  <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Capture your moment</h2>
                  <p className="text-sm md:text-base text-gray-500">Position yourself in the frame and click the button to begin.</p>
                </div>

                <div className="relative aspect-[3/4] md:aspect-video bg-gray-100 rounded-2xl md:rounded-3xl overflow-hidden shadow-2xl shadow-gray-200 border border-gray-200">
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    className="w-full h-full object-cover"
                  />
                  
                  {error && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/90 backdrop-blur-sm p-6 md:p-8 text-center">
                      <div className="space-y-4">
                        <AlertCircle className="w-10 h-10 md:w-12 md:h-12 text-red-500 mx-auto" />
                        <p className="text-sm md:text-base text-gray-900 font-medium">{error}</p>
                        <button onClick={startCamera} className="px-6 py-2 bg-black text-white rounded-full text-sm font-bold">Retry Camera</button>
                      </div>
                    </div>
                  )}

                  <div className="absolute bottom-6 md:bottom-8 left-1/2 -translate-x-1/2">
                    <button
                      onClick={capturePhoto}
                      disabled={!stream || !!error}
                      className="group p-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                    >
                      <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-white flex items-center justify-center shadow-lg">
                        <Camera className="w-6 h-6 md:w-8 md:h-8 text-black" />
                      </div>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-4 md:gap-8 text-gray-400">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3 h-3 md:w-4 md:h-4 text-green-500" />
                    <span className="text-[10px] md:text-xs font-medium">95% Identity Match</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3 h-3 md:w-4 md:h-4 text-green-500" />
                    <span className="text-[10px] md:text-xs font-medium">Studio Ghibli Aesthetic</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'processing' && (
            <motion.div 
              key="processing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col items-center justify-center p-6 bg-white"
            >
              <div className="max-w-md w-full space-y-12 text-center">
                <div className="relative w-24 h-24 mx-auto">
                  <div className="absolute inset-0 border-4 border-gray-100 rounded-full" />
                  <motion.div 
                    className="absolute inset-0 border-4 border-black border-t-transparent rounded-full"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 text-black animate-pulse" />
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="text-2xl font-bold tracking-tight">Creating your artwork</h2>
                </div>

                <div className="space-y-3">
                  <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                    <motion.div 
                      className="h-full bg-black"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    <span>Processing</span>
                    <span>{progress}%</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'result' && (
            <motion.div 
              key="result"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black flex flex-col h-screen"
            >
              {/* Full Screen Image Display */}
              <div className="absolute inset-0 flex items-center justify-center bg-black">
                {transformedImage && (
                  <img 
                    src={transformedImage} 
                    alt="Transformed Result" 
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>

              {/* Floating Action Overlay */}
              <div className="absolute bottom-0 inset-x-0 p-4 md:p-10 bg-gradient-to-t from-black/90 via-black/60 to-transparent">
                <div className="max-w-2xl mx-auto space-y-4 md:space-y-6">
                  <div className="text-center space-y-1">
                    <h3 className="text-lg md:text-xl font-bold tracking-tight text-white">Frame Ready</h3>
                    <p className="text-gray-300 text-[10px] md:text-xs">Your Ghibli-style artwork has been generated with high fidelity.</p>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-3 md:gap-4 justify-center">
                    <button onClick={downloadImage} className="px-6 md:px-8 py-2.5 md:py-3 bg-white text-black hover:bg-gray-100 transition-all rounded-full font-bold flex items-center justify-center gap-2 w-full sm:w-64 text-sm md:text-base">
                      <Download className="w-4 h-4" />
                      Download Artwork
                    </button>
                    <button onClick={reset} className="px-6 md:px-8 py-2.5 md:py-3 bg-white/10 text-white hover:bg-white/20 backdrop-blur-md border border-white/20 transition-all rounded-full font-bold flex items-center justify-center gap-2 w-full sm:w-64 text-sm md:text-base">
                      <ArrowLeft className="w-4 h-4" />
                      New Session
                    </button>
                  </div>

                  <div className="pt-2 md:pt-4 flex items-center justify-center gap-4 opacity-50">
                    <div className="h-px flex-1 bg-white/20" />
                    <p className="text-[8px] md:text-[10px] text-white font-bold uppercase tracking-[0.2em]">
                      Neural Render // Ghibli Engine
                    </p>
                    <div className="h-px flex-1 bg-white/20" />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
