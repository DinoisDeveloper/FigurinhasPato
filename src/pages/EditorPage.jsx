import React, { useRef, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import * as fabric from 'fabric'; 
import { db } from '../db';
import { 
  ArrowLeft, Type, Image as ImageIcon, Check, Layers, 
  Trash2, Copy, Move, Palette, RotateCw, Filter, Scissors, Plus, 
  Play, Pause, Share2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { parseGIF, decompressFrames } from 'gifuct-js';

export function EditorPage() {
  const { packId, stickerId } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const [fCanvas, setFCanvas] = useState(null);
  const [selectedObject, setSelectedObject] = useState(null);
  const [activeTab, setActiveTab] = useState('add');
  const [isSaving, setIsSaving] = useState(false);
  
  const [gifFrames, setGifFrames] = useState([]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playRef = useRef(null);

  useEffect(() => {
    // Standard 512x512 for max compatibility
    const canvas = new fabric.Canvas(canvasRef.current, {
      width: 512,
      height: 512,
      backgroundColor: '#1a1a24',
    });
    setFCanvas(canvas);

    const handlePaste = async (e) => {
      const items = (e.clipboardData || e.originalEvent.clipboardData).items;
      for (let index in items) {
        const item = items[index];
        if (item.kind === 'file') {
          const blob = item.getAsFile();
          handleGenericFile(blob, canvas);
        }
      }
    };

    window.addEventListener('paste', handlePaste);

    canvas.on('selection:created', (e) => setSelectedObject(e.selected[0]));
    canvas.on('selection:updated', (e) => setSelectedObject(e.selected[0]));
    canvas.on('selection:cleared', () => setSelectedObject(null));

    if (stickerId) {
      loadExistingSticker(canvas);
    }

    return () => {
      window.removeEventListener('paste', handlePaste);
      canvas.dispose();
      if (playRef.current) clearInterval(playRef.current);
    };
  }, []);

  const handleGenericFile = async (file, canvas) => {
    if (file.type === 'image/gif') {
      await processGIF(file, canvas);
    } else {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const img = await fabric.FabricImage.fromURL(event.target.result);
          addImageToCanvas(img, canvas || fCanvas);
        } catch (err) {
          console.error(err);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const processGIF = async (file, canvas) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const gif = parseGIF(e.target.result);
      const frames = decompressFrames(gif, true);
      const canvasFrames = frames.map(frame => {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = frame.dims.width;
        tempCanvas.height = frame.dims.height;
        const ctx = tempCanvas.getContext('2d');
        const imageData = ctx.createImageData(frame.dims.width, frame.dims.height);
        imageData.data.set(frame.patch);
        ctx.putImageData(imageData, 0, 0);
        return tempCanvas.toDataURL();
      });

      setGifFrames(canvasFrames);
      setCurrentFrameIndex(0);
      const img = await fabric.FabricImage.fromURL(canvasFrames[0]);
      addImageToCanvas(img, canvas || fCanvas);
    };
    reader.readAsArrayBuffer(file);
  };

  const addImageToCanvas = (img, canvas) => {
    const t = canvas || fCanvas;
    if (!t) return;
    const scale = Math.min(480 / img.width, 480 / img.height);
    img.set({ scaleX: scale, scaleY: scale });
    t.centerObject(img);
    t.add(img);
    t.setActiveObject(img);
    t.requestRenderAll();
    setActiveTab('edit');
  };

  const updateFrame = async (index) => {
    if (!gifFrames[index] || !selectedObject || selectedObject.type !== 'image') return;
    const img = await fabric.FabricImage.fromURL(gifFrames[index]);
    img.set({
      left: selectedObject.left, top: selectedObject.top,
      scaleX: selectedObject.scaleX, scaleY: selectedObject.scaleY,
      angle: selectedObject.angle, originX: selectedObject.originX, originY: selectedObject.originY
    });
    fCanvas.remove(selectedObject);
    fCanvas.add(img);
    fCanvas.setActiveObject(img);
    setSelectedObject(img);
    fCanvas.requestRenderAll();
    setCurrentFrameIndex(index);
  };

  const togglePlay = () => {
    if (isPlaying) clearInterval(playRef.current);
    else playRef.current = setInterval(() => {
        setCurrentFrameIndex(prev => {
          const next = (prev + 1) % gifFrames.length;
          updateFrame(next);
          return next;
        });
      }, 100);
    setIsPlaying(!isPlaying);
  };

  const loadExistingSticker = async (canvas) => {
    const s = await db.stickers.get(Number(stickerId));
    if (s) {
       const img = await fabric.FabricImage.fromURL(s.data);
       canvas.centerObject(img);
       canvas.add(img);
       canvas.requestRenderAll();
    }
  };

  const addText = async () => {
    const text = new fabric.IText('Clique aqui', {
      left: 256, top: 256, originX: 'center', originY: 'center',
      fontFamily: 'Impact', fontSize: 50, fill: '#ffffff', stroke: '#000000', strokeWidth: 2
    });
    fCanvas.add(text);
    fCanvas.setActiveObject(text);
    fCanvas.requestRenderAll();
    setActiveTab('edit');
  };

  const saveSticker = async () => {
    if (!fCanvas) return;
    setIsSaving(true);
    fCanvas.discardActiveObject().requestRenderAll();
    const dataUrl = fCanvas.toDataURL({ format: 'webp', quality: 0.9 });
    try {
      if (stickerId) await db.stickers.update(Number(stickerId), { data: dataUrl });
      else await db.stickers.add({ packId: Number(packId), data: dataUrl, order: Date.now() });
      navigate(`/pack/${packId}`);
    } catch (err) { alert('Erro ao salvar!'); }
    setIsSaving(false);
  };

  return (
    <div className="flex flex-col h-full gap-4 max-w-full pb-32">
      <header className="flex items-center justify-between gap-4 p-2">
        <button onClick={() => navigate(`/pack/${packId}`)} className="p-2 hover:bg-white/5 rounded-full"><ArrowLeft /></button>
        <h2 className="text-xl font-bold flex-1 gradient-text uppercase">Editor Figurinha</h2>
        <button onClick={saveSticker} className="btn-primary flex items-center gap-2 px-6 shadow-glow" disabled={isSaving}>
          {isSaving ? 'Fritando...' : <><Check size={18} /> Salvar</>}
        </button>
      </header>

      <div className="flex flex-col lg:flex-row gap-6 items-center">
        {/* Simple 512x512 Canvas */}
        <div className="relative p-1 bg-gradient-to-br from-accent to-purple-800 rounded-2xl shadow-2xl">
           <div className="bg-[#14141e] rounded-xl overflow-hidden" style={{ width: '512px', height: '512px', maxWidth: 'calc(100vw - 40px)', maxHeight: 'calc(100vw - 40px)' }}>
              <canvas ref={canvasRef} />
           </div>
        </div>

        {/* Toolbar */}
        <div className="w-full max-w-[512px] flex flex-col gap-4">
           {gifFrames.length > 0 && (
             <div className="glass-card p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between px-2">
                   <button onClick={togglePlay} className="p-2 bg-accent/20 text-accent rounded-full">{isPlaying ? <Pause size={16}/> : <Play size={16}/>}</button>
                   <span className="text-[10px] font-bold text-text-secondary uppercase">GIF Timeline</span>
                </div>
                <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar">
                   {gifFrames.map((frame, i) => (
                     <button key={i} onClick={() => updateFrame(i)} className={`flex-none w-10 h-10 rounded-md border-2 ${currentFrameIndex === i ? 'border-accent' : 'border-transparent opacity-50'}`}><img src={frame} className="w-full h-full object-cover" /></button>
                   ))}
                </div>
             </div>
           )}

           <div className="glass-card p-2 flex gap-1">
              {['add', 'edit', 'filters'].map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`flex-1 p-3 rounded-lg text-[10px] font-bold uppercase ${activeTab === tab ? 'bg-accent text-white' : 'text-text-secondary'}`}>{tab}</button>
              ))}
           </div>

           <div className="glass-card p-6 min-h-[250px]">
              <AnimatePresence mode="wait">
                {activeTab === 'add' && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-2 gap-4">
                    <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-accent gap-2">
                       <ImageIcon size={28} />
                       <span className="text-[10px] font-bold">IMAGEM</span>
                       <input type="file" className="hidden" onChange={(e) => handleGenericFile(e.target.files[0])} />
                    </label>
                    <button onClick={addText} className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-white/10 rounded-xl hover:border-accent gap-2">
                       <Type size={28} />
                       <span className="text-[10px] font-bold">TEXTO</span>
                    </button>
                    <div className="col-span-2 text-center text-[9px] text-text-secondary opacity-60">Para colar uma imagem, use <b>CTRL + V</b></div>
                  </motion.div>
                )}

                {activeTab === 'edit' && selectedObject && (
                   <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-4">
                      <div className="flex items-center justify-between border-b border-white/5 pb-2">
                         <span className="text-[10px] font-bold text-text-secondary">AJUSTES</span>
                         <button onClick={() => { fCanvas.remove(selectedObject); fCanvas.requestRenderAll(); }} className="text-danger p-2"><Trash2 size={16}/></button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => { selectedObject.set('shadow', new fabric.Shadow({ blur: 15, color: '#000000a0' })); fCanvas.requestRenderAll(); }} className="btn-secondary text-[10px] py-3">ADD SOMBRA</button>
                        <button onClick={() => { fCanvas.bringObjectToFront(selectedObject); fCanvas.requestRenderAll(); }} className="btn-secondary text-[10px] py-3">TRAZER TOPO</button>
                      </div>
                   </motion.div>
                )}

                {activeTab === 'filters' && selectedObject?.type === 'image' && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-2 gap-2">
                     <button onClick={async () => { selectedObject.filters = [new fabric.filters.Grayscale()]; await selectedObject.applyFilters(); fCanvas.requestRenderAll(); }} className="btn-secondary text-[10px] py-3 uppercase">P&B</button>
                     <button onClick={async () => { selectedObject.filters = []; await selectedObject.applyFilters(); fCanvas.requestRenderAll(); }} className="btn-secondary text-[10px] py-3 uppercase">REMOVER</button>
                  </motion.div>
                )}
              </AnimatePresence>
           </div>
        </div>
      </div>
    </div>
  );
}
