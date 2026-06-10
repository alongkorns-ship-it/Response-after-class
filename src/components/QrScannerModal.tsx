import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Camera, UploadCloud, AlertCircle, Sparkles, RefreshCw, AlertTriangle, FileImage } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (pin: string) => void;
}

export default function QrScannerModal({ isOpen, onClose, onScanSuccess }: QrScannerModalProps) {
  const [activeTab, setActiveTab] = useState<'camera' | 'upload'>('camera');
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraState, setCameraState] = useState<'loading' | 'active' | 'error'>('loading');
  const [cameraPermissionError, setCameraPermissionError] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  
  const qrCodeInstanceRef = useRef<Html5Qrcode | null>(null);
  const elementId = "html5-qr-video-feed";

  // Scan file handler for Image Upload Tab
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setScanError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      // Create off-screen Html5Qrcode reader just for scanning a file
      const html5QrCode = new Html5Qrcode("upload-temp-container");
      const decodedText = await html5QrCode.scanFile(file, true);
      
      // Parse the PIN out of QR payload
      const pin = extractPinFromText(decodedText);
      if (pin) {
        onScanSuccess(pin);
        onClose();
      } else {
        setScanError('พบข้อมูลในคิวอาร์โค้ด แต่ไม่ใช่รหัสห้องเรียน 6 หลักที่ถูกต้อง');
      }
    } catch (err: any) {
      console.error(err);
      setScanError('ไม่ชำนาญในการอ่านคิวอาร์โค้ดนี้ กรุณาใช้รูปภาพอื่นหรือตรวจสอบความชัดเจนของโค้ด');
    }
  };

  // Helper to extract 6-digit PIN from scan result
  const extractPinFromText = (text: string): string | null => {
    if (!text) return null;
    const cleanText = text.trim();
    // Look for /join/123456 or PIN = 123456 or standalone 6 numbers
    const match = cleanText.match(/(?:join\/|code=|^)(\d{6})(?:\b|$)/i) || cleanText.match(/(\d{6})/);
    return match ? match[1] : null;
  };

  // Active Camera Stream Effect
  useEffect(() => {
    if (!isOpen || activeTab !== 'camera') {
      stopCamera();
      return;
    }

    setCameraState('loading');
    setScanError(null);
    setCameraPermissionError(false);

    // Give a short delay to ensure modal element is rendered in DOM
    const timer = setTimeout(() => {
      startCamera();
    }, 350);

    return () => {
      clearTimeout(timer);
      stopCamera();
    };
  }, [isOpen, activeTab]);

  const startCamera = async () => {
    try {
      // Clean up previous instance just in case
      if (qrCodeInstanceRef.current) {
        try {
          await qrCodeInstanceRef.current.stop();
        } catch (e) {
          // ignore
        }
      }

      const html5QrCode = new Html5Qrcode(elementId);
      qrCodeInstanceRef.current = html5QrCode;

      setCameraState('loading');
      
      await html5QrCode.start(
        { facingMode: "environment" },
        {
          fps: 15,
          qrbox: (width, height) => {
            const minSize = Math.min(width, height);
            const boxSize = Math.floor(minSize * 0.7);
            return {
              width: boxSize < 180 ? 180 : boxSize > 250 ? 250 : boxSize,
              height: boxSize < 180 ? 180 : boxSize > 250 ? 250 : boxSize
            };
          }
        },
        (decodedText) => {
          // Success callback
          const pin = extractPinFromText(decodedText);
          if (pin) {
            // Stop camera and trigger success callback
            stopCamera();
            onScanSuccess(pin);
            onClose();
          } else {
            setScanError('คิวอาร์โค้ดนี้ไม่ได้บันทึกรหัส PIN 6 หลักที่ถูกต้อง');
          }
        },
        (errorMessage) => {
          // Verbose log from engine, usually ignorable
        }
      );

      setCameraState('active');
      setHasStarted(true);
    } catch (err: any) {
      console.error("Camera start failed", err);
      setCameraState('error');
      
      const errMsg = err?.toString() || '';
      if (errMsg.includes('NotAllowedError') || errMsg.includes('Permission denied') || errMsg.includes('permission')) {
        setCameraPermissionError(true);
      }
      setScanError('ไม่สามารถเข้าถึงกล้องถ่ายรูปได้ กรุณาโปรดอนุญาตสิทธิ์การใช้งานกล้องในเบราว์เซอร์ของคุณ หรือลองใช้แถบ "อัปโหลดรูปภาพ" ด้านบนแทน');
    }
  };

  const stopCamera = () => {
    if (qrCodeInstanceRef.current && qrCodeInstanceRef.current.isScanning) {
      qrCodeInstanceRef.current.stop()
        .then(() => {
          qrCodeInstanceRef.current = null;
          setHasStarted(false);
        })
        .catch((err) => {
          console.error("Failed to stop QR camera stream safely", err);
        });
    } else {
      qrCodeInstanceRef.current = null;
      setHasStarted(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" id="qr-scanner-modal-overlay">
      {/* Backdrop */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.6 }}
        exit={{ opacity: 0 }}
        onClick={() => {
          stopCamera();
          onClose();
        }}
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
      />

      {/* Temp upload scan container (hidden offscreen as required by library to read files) */}
      <div id="upload-temp-container" className="hidden" aria-hidden="true"></div>

      {/* Modal Container */}
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 15 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 15 }}
        className="bg-white rounded-3xl w-full max-w-md shadow-2xl relative z-10 overflow-hidden border border-slate-100 flex flex-col"
        id="qr-scanner-modal-content"
      >
        {/* Header bar */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Camera className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 leading-tight">สแกนคิวอาร์ห้องเรียน</h3>
              <p className="text-[10px] text-slate-400 font-medium">เข้าประเมินผลผ่าน QR Code อัตโนมัติ</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full cursor-pointer transition-colors"
            id="close-qr-scanner-btn"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-100 text-xs font-bold font-sans">
          <button 
            onClick={() => setActiveTab('camera')}
            className={`flex-1 py-3 text-center transition-all border-b-2 cursor-pointer ${activeTab === 'camera' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            กล้องสแกนสด
          </button>
          <button 
            onClick={() => setActiveTab('upload')}
            className={`flex-1 py-3 text-center transition-all border-b-2 cursor-pointer ${activeTab === 'upload' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            อัปโหลดรูปภาพ
          </button>
        </div>

        {/* Pane Body context */}
        <div className="p-6 flex-grow flex flex-col justify-center">

          <AnimatePresence mode="wait">
            {activeTab === 'camera' ? (
              // TAB 1: Realtime Camera Feed
              <motion.div 
                key="camera-tab"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-5"
              >
                {/* Camera container viewport */}
                <div className="relative aspect-square w-full max-w-[240px] mx-auto bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-md">
                  {/* Invisible div that html5-qrcode hooks into */}
                  <div 
                    id={elementId} 
                    className="w-full h-full object-cover [&_video]:w-full [&_video]:h-full [&_video]:object-cover"
                  ></div>

                  {/* Loading camera state cover */}
                  {cameraState === 'loading' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 text-slate-400 p-4 text-center">
                      <RefreshCw className="h-7 w-7 text-blue-500 animate-spin mb-2" />
                      <p className="text-[11px] font-semibold">กำลังเชื่อมต่อกล้องถ่ายรูป...</p>
                    </div>
                  )}

                  {/* Live viewfinder overlay */}
                  {cameraState === 'active' && (
                    <>
                      {/* Laser scanner effect */}
                      <div className="absolute left-0 right-0 h-0.5 bg-rose-500 shadow-[0_0_8px_#ef4444] animate-[bounce_2s_infinite] top-[15%]"></div>
                      
                      {/* Sub-Target frame bounds */}
                      <div className="absolute inset-0 border-[3px] border-slate-950/40 pointer-events-none"></div>
                      
                      {/* Modern active indicator label */}
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-slate-950/80 text-white rounded-full px-2.5 py-1 text-[9px] flex items-center space-x-1 whitespace-nowrap backdrop-blur-xs font-semibold">
                        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
                        <span>ส่องคิวอาร์โค้ดในช่อง</span>
                      </div>
                    </>
                  )}

                  {/* Camera general error state cover */}
                  {cameraState === 'error' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 text-slate-400 p-4 text-center">
                      <AlertTriangle className="h-8 w-8 text-rose-500 mb-2 animate-pulse" />
                      <p className="text-[11px] font-bold text-rose-450">ไม่สามารถเชื่อมต่อกล้องได้</p>
                      <p className="text-[9px] text-slate-500 leading-normal mt-1">
                        {cameraPermissionError 
                          ? 'กล้องถูกปิดกั้นการเข้าถึงสิทธิ์' 
                          : 'ไม่พบอุปกรณ์ถ่ายภาพหรือกล้องไม่ว่าง'}
                      </p>
                    </div>
                  )}
                </div>

                {cameraPermissionError && (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-left space-y-1">
                    <div className="flex items-center space-x-1.5 text-amber-800 text-xs font-extrabold">
                      <AlertCircle className="h-4.5 w-4.5 text-amber-600" />
                      <span>วิธีปลดเคสสิทธิ์กล้อง (Camera Permission Guide)</span>
                    </div>
                    <ul className="text-[10px] text-amber-700 space-y-1 leading-normal list-disc pl-4 font-medium">
                      <li>คลิกสัญลักษณ์แม่กุญแจ 🔒 ที่แถบตำแหน่ง URL ของเบราว์เซอร์</li>
                      <li>เปลี่ยนจาก "ไม่อนุญาต/ปิดกั้น (Block)" เป็น "อนุญาต (Allow)" ในหัวข้อสิทธิ์ของกล้อง (Camera)</li>
                      <li>กดปุ่มรีสตาร์ทกล้องกลมๆ ด้านล่างเพื่อลองอีกครั้ง</li>
                    </ul>
                  </div>
                )}
              </motion.div>
            ) : (
              // TAB 2: Drag and drop/select static image
              <motion.div 
                key="upload-tab"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="space-y-4"
              >
                <label className="border-2 border-dashed border-slate-200 hover:border-blue-400 bg-slate-50 hover:bg-blue-50/20 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 min-h-[180px]">
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleFileUpload} 
                    className="hidden" 
                  />
                  <div className="p-3 bg-white border border-slate-100 rounded-full shadow-sm text-blue-500 mb-3">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-700">คลิกเลือกรูปภาพ หรือ ลากไฟล์วางทีนี่</span>
                  <span className="text-[10px] text-slate-400 mt-1 font-medium">รองรับรูปถ่าย โคลสเซ็ป หรือรูปแคปหน้าจอที่มี QR Code</span>
                </label>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Feedback & General Error Alert Area */}
          {scanError && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 p-3.5 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl flex items-start space-x-2 text-left"
            >
              <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-500" />
              <p className="text-[11px] leading-relaxed font-semibold">{scanError}</p>
            </motion.div>
          )}
        </div>

        {/* Footer info action button (especially to retry camera) */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-[11px] text-slate-400 font-sans">
          <span className="flex items-center space-x-1.5 font-medium">
            <Sparkles className="h-3.5 w-3.5 text-blue-500" />
            <span>ถอดค่ารหัส PIN คลาสรูมได้ทันใจ</span>
          </span>
          {activeTab === 'camera' && cameraState === 'error' && (
            <button
              onClick={startCamera}
              className="flex items-center space-x-1 text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 py-1 px-2.5 rounded-lg font-bold transition-all cursor-pointer"
            >
              <RefreshCw className="h-3 w-3 animate-spin duration-3000" />
              <span>ลองเชื่อมต่อกล้องใหม่</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
