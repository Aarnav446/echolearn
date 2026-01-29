
import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, EyeOff, Users, Video, VideoOff, CameraOff } from 'lucide-react';

interface ProctoringProps {
    onAlert: (type: 'gaze' | 'multiple_faces' | 'missing', message: string) => void;
    isActive: boolean;
}

export const Proctoring: React.FC<ProctoringProps> = ({ onAlert, isActive }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const [status, setStatus] = useState<'active' | 'alert' | 'error' | 'off' | 'not-found'>('active');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    
    useEffect(() => {
        if (!isActive) {
            setStatus('off');
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(t => t.stop());
                streamRef.current = null;
            }
            if (videoRef.current) videoRef.current.srcObject = null;
            return;
        }

        let mounted = true;

        const startCamera = async () => {
            try {
                // Check if mediaDevices is supported
                if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                    throw new Error("Browser does not support media devices.");
                }

                const stream = await navigator.mediaDevices.getUserMedia({ 
                    video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 15 } } 
                });
                
                if (!mounted) {
                    stream.getTracks().forEach(t => t.stop());
                    return;
                }

                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.play().catch(console.error);
                }
                setStatus('active');
                setErrorMessage(null);

            } catch (err: any) {
                if (mounted) {
                    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
                        setStatus('not-found');
                        setErrorMessage("No camera hardware detected.");
                    } else {
                        setStatus('error');
                        setErrorMessage(err.message || "Hardware access restricted.");
                    }
                    onAlert('missing', "Proctoring Feed Offline");
                }
            }
        };

        startCamera();

        return () => {
            mounted = false;
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(t => t.stop());
                streamRef.current = null;
            }
        };
    }, [isActive, onAlert]);

    if (status === 'off' || !isActive) {
        return (
            <div className="relative rounded-lg overflow-hidden bg-slate-900 aspect-video border border-white/5 flex flex-col items-center justify-center text-slate-500">
                <VideoOff size={32} className="opacity-20 mb-2" />
                <span className="text-[10px] font-black uppercase tracking-widest opacity-30">Camera Disabled</span>
            </div>
        );
    }

    if (status === 'not-found') {
        return (
            <div className="relative rounded-lg overflow-hidden bg-slate-900 aspect-video border border-white/5 flex flex-col items-center justify-center text-slate-500">
                <CameraOff size={32} className="opacity-20 mb-2" />
                <span className="text-[10px] font-black uppercase tracking-widest opacity-30 text-center px-4">Camera Hardware Not Detected</span>
            </div>
        );
    }

    if (status === 'error') {
        return (
            <div className="relative rounded-lg overflow-hidden bg-red-950/20 aspect-video border border-red-500/10 flex flex-col items-center justify-center text-red-400">
                <AlertTriangle size={32} className="mb-2" />
                <span className="text-[10px] font-black uppercase tracking-widest text-center px-4">{errorMessage}</span>
            </div>
        );
    }

    return (
        <div className="relative rounded-lg overflow-hidden bg-black aspect-video border border-emerald-500/10 shadow-inner group">
            <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover opacity-80" />
            
            <div className="absolute top-2 left-2 bg-black/60 px-2 py-1 rounded text-[8px] text-white font-mono flex items-center space-x-1 backdrop-blur-md">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>SECURE FEED</span>
            </div>
        </div>
    );
};
