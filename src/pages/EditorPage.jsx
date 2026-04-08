import React, { useRef, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import * as fabric from 'fabric'; 
import { db } from '../db';
import { 
  ArrowLeft, Type, Image as ImageIcon, Check, Layers, 
  Trash2, Copy, Move, Palette, RotateCw, Filter, Scissors, Plus, 
  Play, Pause, FastForward, Rewind, Scissors as TrimIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { parseGIF, decompressFrames } from 'gifuct-js';

export function EditorPage() {
  const { packId, stickerId } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [fCanvas, setFCanvas] = useState(null);
  const [selectedObject, setSelectedObject] = useState(null);
  const [activeTab, setActiveTab] = useState('add');
  const [isSaving, setIsSaving] = useState(false);
  
  const [gifFrames, setGifFrames] = useState([]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playRef = useRef(null);

  useEffect(() => {
    const canvas = new fabric.Canvas(canvasRef.current, {
      width: 700,
      height: 700,
      backgroundColor: 'transparent',
      preserveObjectStacking: true
    });
    setFCanvas(canvas);

    // Add Premium Safe Area Mask (4 Rects for reliability)
    const maskColor = 'rgba(0,0,0,0.7)';
    const maskConfig = { fill: maskColor, selectable: false, evented: false, name: 'sticker-mask' };
    
    const maskTop = new fabric.Rect({ ...maskConfig, left: 0, top: 0, width: 700, height: 94 });
    const maskBottom = new fabric.Rect({ ...maskConfig, left: 0, top: 606, width: 700, height: 94 });
    const maskLeft = new fabric.Rect({ ...maskConfig, left: 0, top: 94, width: 94, height: 512 });
    const maskRight = new fabric.Rect({ ...maskConfig, left: 606, top: 94, width: 94, height: 512 });

    const guide = new fabric.Rect({
      left: 94,
      top: 94,
      width: 512,
      height: 512,
      fill: 'transparent',
      stroke: '#7c4dff',
      strokeDashArray: [10, 5],
      strokeWidth: 2,
      selectable: false,
      evented: false,
      name: 'sticker-guide'
    });

    canvas.add(maskTop, maskBottom, maskLeft, maskRight, guide);

    const updateSize = () => {
      if (!containerRef.current || !canvas) return;
      const el = containerRef.current;
      const width = el.clientWidth;
      const scale = width / 700;
      // We keep the internal resolution at 700x700
      canvas.setDimensions({ width: width, height: width }, { cssOnly: true });
      canvas.setZoom(scale);
    };

    window.addEventListener('resize', updateSize);
    setTimeout(updateSize, 100); // Initial sync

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
      window.removeEventListener('resize', updateSize);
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
          console.error("Erro ao carregar imagem:", err);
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
    const targetCanvas = canvas || fCanvas;
    if (!targetCanvas) return;
    const scale = Math.min(500 / img.width, 500 / img.height) * 0.9;
    img.set({
      scaleX: scale,
      scaleY: scale,
      left: 350,
      top: 350,
      originX: 'center',
      originY: 'center'
    });
    targetCanvas.add(img);
    targetCanvas.setActiveObject(img);
    targetCanvas.requestRenderAll();
    setActiveTab('edit');
  };

  const updateFrame = async (index) => {
    if (!gifFrames[index] || !selectedObject || selectedObject.type !== 'image') return;
    const img = await fabric.FabricImage.fromURL(gifFrames[index]);
    const oldProps = {
      left: selectedObject.left,
      top: selectedObject.top,
      scaleX: selectedObject.scaleX,
      scaleY: selectedObject.scaleY,
      angle: selectedObject.angle,
      originX: selectedObject.originX,
      originY: selectedObject.originY
    };

    fCanvas.remove(selectedObject);
    img.set(oldProps);
    fCanvas.add(img);
    fCanvas.setActiveObject(img);
    setSelectedObject(img);
    fCanvas.requestRenderAll();
    setCurrentFrameIndex(index);
  };

  const togglePlay = () => {
    if (isPlaying) {
      clearInterval(playRef.current);
    } else {
      playRef.current = setInterval(() => {
        setCurrentFrameIndex(prev => {
          const next = (prev + 1) % gifFrames.length;
          updateFrame(next);
          return next;
        });
      }, 100);
    }
    setIsPlaying(!isPlaying);
  };

  const loadExistingSticker = async (canvas) => {
    const s = await db.stickers.get(Number(stickerId));
    if (s) {
       const img = await fabric.FabricImage.fromURL(s.data);
       img.set({ left: 350, top: 350, originX: 'center', originY: 'center' });
       canvas.add(img);
       canvas.requestRenderAll();
    }
  };

  const addText = async () => {
    const text = new fabric.IText('Meme text', {
      left: 350, top: 350, originX: 'center', originY: 'center',
      fontFamily: 'Impact', fontSize: 60,
      fill: '#ffffff', stroke: '#000000', strokeWidth: 2, textAlign: 'center'
    });
    fCanvas.add(text);
    fCanvas.setActiveObject(text);
    fCanvas.requestRenderAll();
    setActiveTab('edit');
  };

  const saveSticker = async () => {
    if (!fCanvas) return;
    setIsSaving(true);
    
    // Find and hide guide objects
    const masks = fCanvas.getObjects().filter(obj => obj.name === 'sticker-mask');
    const guide = fCanvas.getObjects().find(obj => obj.name === 'sticker-guide');
    masks.forEach(m => m.visible = false);
    if (guide) guide.visible = false;

    fCanvas.discardActiveObject();
    fCanvas.requestRenderAll();
    
    const dataUrl = fCanvas.toDataURL({ 
      format: 'webp', 
      quality: 0.9,
      left: 94,
      top: 94,
      width: 512,
      height: 512
    });

    masks.forEach(m => m.visible = true);
    if (guide) guide.visible = true;
    fCanvas.requestRenderAll();
    
    try {
      if (stickerId) await db.stickers.update(Number(stickerId), { data: dataUrl });
      else await db.stickers.add({ packId: Number(packId), data: dataUrl, order: Date.now() });
      navigate(`/pack/${packId}`);
    } catch (err) { alert('Erro ao salvar!'); }
    setIsSaving(false);
  };

  return (
    <div className="flex flex-col h-full gap-4 max-w-full pb-32">
      <header className="flex items-center justify-between gap-4">
        <button onClick={() => navigate(`/pack/${packId}`)} className="p-2 hover:bg-white/5 rounded-full text-text-secondary"><ArrowLeft /></button>
        <h2 className="text-xl font-bold flex-1 gradient-text uppercase tracking-widest">Editor Pro</h2>
        <button onClick={saveSticker} className="btn-primary flex items-center gap-2 px-6" disabled={isSaving}>
          {isSaving ? 'Processando...' : <><Check size={18} /> Salvar</>}
        </button>
      </header>

      <div className="flex flex-col lg:flex-row gap-8 items-center lg:items-start">
        {/* Canvas Area */}
        <div className="flex flex-col gap-4 w-full lg:w-auto items-center">
           <div ref={containerRef} className="relative group p-4 bg-white/5 rounded-3xl border border-white/10 w-full max-w-[500px] aspect-square flex items-center justify-center">
              <div 
                className="bg-[#14141e] rounded-xl overflow-hidden shadow-2xl relative" 
                style={{ width: '100%', height: '100%' }}
              >
                 <canvas ref={canvasRef} />
                 <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-accent/20 px-3 py-1 rounded-full text-[8px] font-bold text-accent pointer-events-none z-10">ÁREA DA FIGURINHA</div>
              </div>
           </div>

           {/* Timeline for GIFs */}
           {gifFrames.length > 0 && (
             <div className="glass-card p-4 flex flex-col gap-4 w-full max-w-[500px]">
                <div className="flex items-center justify-between">
                   <div className="flex items-center gap-2">
                      <button onClick={togglePlay} className="p-2 bg-accent/20 text-accent rounded-full hover:bg-accent/40">
                         {isPlaying ? <Pause size={18}/> : <Play size={18}/>}
                      </button>
                      <span className="text-[10px] font-bold text-text-secondary uppercase">Timeline</span>
                   </div>
                   <span className="text-[10px] text-accent font-bold">{currentFrameIndex + 1} / {gifFrames.length}</span>
                </div>
                
                <div className="flex gap-1 overflow-x-auto pb-2 scrollbar-hide no-scrollbar">
                   {gifFrames.map((frame, i) => (
                     <button 
                        key={i} 
                        onClick={() => updateFrame(i)}
                        className={`flex-none w-12 h-12 rounded-lg border-2 transition-all overflow-hidden ${currentFrameIndex === i ? 'border-accent scale-110' : 'border-transparent opacity-50'}`}
                     >
                        <img src={frame} className="w-full h-full object-cover" />
                     </button>
                   ))}
                </div>
             </div>
           )}
        </div>

        {/* Toolbar */}
        <div className="flex-1 w-full max-w-[500px] flex flex-col gap-6">
           <div className="glass-card p-2 flex gap-1">
              {['add', 'edit', 'filters'].map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`flex-1 p-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-accent text-white shadow-lg' : 'text-text-secondary hover:bg-white/5'}`}>{tab}</button>
              ))}
           </div>

           <div className="glass-card p-6 min-h-[300px]">
              <AnimatePresence mode="wait">
                {activeTab === 'add' && (
                  <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="grid grid-cols-2 gap-4">
                    <label className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-white/10 rounded-2xl cursor-pointer hover:border-accent hover:bg-accent/5 transition-all gap-3 group text-text-secondary">
                       <ImageIcon size={32} />
                       <span className="text-[10px] font-bold uppercase">Importar</span>
                       <input type="file" className="hidden" onChange={(e) => handleGenericFile(e.target.files[0])} />
                    </label>
                    <button onClick={addText} className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-white/10 rounded-2xl hover:border-accent hover:bg-accent/5 transition-all gap-3 text-text-secondary">
                       <Type size={32} />
                       <span className="text-[10px] font-bold uppercase">Texto</span>
                    </button>
                    <div className="col-span-2 p-4 bg-white/5 rounded-xl text-center">
                       <p className="text-[10px] text-text-secondary">Pressione <b>CTRL + V</b> para colar imagens.</p>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'edit' && selectedObject && (
                   <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="flex flex-col gap-6">
                      <div className="flex items-center justify-between border-b border-white/5 pb-4">
                         <h3 className="text-[10px] font-bold uppercase text-text-secondary tracking-widest">Ações do Objeto</h3>
                         <button onClick={() => { fCanvas.remove(selectedObject); fCanvas.requestRenderAll(); }} className="text-danger p-2 hover:bg-danger/10 rounded-lg"><Trash2 size={18}/></button>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <button onClick={() => { selectedObject.set('shadow', new fabric.Shadow({ blur: 20, color: 'rgba(0,0,0,0.8)', offsetX: 5, offsetY: 5 })); fCanvas.requestRenderAll(); }} className="btn-secondary text-[10px] font-bold flex items-center justify-center gap-2 py-4"><Palette size={14}/> Add Sombra</button>
                        <button onClick={() => { fCanvas.bringObjectToFront(selectedObject); fCanvas.requestRenderAll(); }} className="btn-secondary text-[10px] font-bold flex items-center justify-center gap-2 py-4"><Layers size={14}/> Trazer p/ Topo</button>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <button onClick={() => {
                          const w = selectedObject.getScaledWidth();
                          const h = selectedObject.getScaledHeight();
                          selectedObject.set('clipPath', new fabric.Circle({ 
                            radius: Math.min(w, h)/2, 
                            originX: 'center', 
                            originY: 'center' 
                          }));
                          fCanvas.requestRenderAll();
                        }} className="btn-secondary text-[10px] font-bold py-4 uppercase">Corte Circular</button>
                        <button onClick={() => { selectedObject.set('clipPath', null); fCanvas.requestRenderAll(); }} className="btn-secondary text-[10px] font-bold py-4 uppercase">Limpar Corte</button>
                      </div>
                   </motion.div>
                )}
                
                {activeTab === 'edit' && !selectedObject && (
                   <div className="flex flex-col items-center justify-center h-full text-text-secondary text-sm opacity-50 p-12 text-center">
                      <Move size={48} className="mb-4" />
                      <p>Toque em uma imagem ou texto no canvas para editar</p>
                   </div>
                )}

                {activeTab === 'filters' && (
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="flex flex-col gap-6">
                    {!selectedObject || selectedObject.type !== 'image' ? (
                      <div className="p-12 text-center text-text-secondary text-sm opacity-50 italic">Selecione uma imagem para aplicar filtros</div>
                    ) : (
                      <div className="grid grid-cols-2 gap-4">
                         <button 
                          onClick={async () => {
                            selectedObject.filters = [new fabric.filters.Grayscale()];
                            await selectedObject.applyFilters();
                            fCanvas.requestRenderAll();
                          }}
                          className="btn-secondary text-[10px] font-bold py-4 uppercase"
                         >Preto e Branco</button>
                         <button 
                          onClick={async () => {
                            selectedObject.filters = [];
                            await selectedObject.applyFilters();
                            fCanvas.requestRenderAll();
                          }}
                          className="btn-secondary text-[10px] font-bold py-4 uppercase"
                         >Original</button>
                         <div className="col-span-2 border-t border-white/5 pt-8 mt-4 text-center">
                            <button className="w-full bg-accent text-white p-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-3 hover:bg-accent-hover shadow-lg shadow-accent/20">
                               <Scissors size={18}/> Remover Fundo (IA)
                            </button>
                            <p className="text-[10px] text-text-secondary mt-3 opacity-60">Integração com Remove.bg</p>
                         </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
           </div>
        </div>
      </div>
    </div>
  );
}
