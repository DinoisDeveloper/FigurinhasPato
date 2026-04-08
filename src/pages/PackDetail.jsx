import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db } from '../db';
import { Plus, LayoutGrid, Image as ImageIcon, Trash2, ArrowLeft, Download, Share2 } from 'lucide-react';
import { motion } from 'framer-motion';
import JSZip from 'jszip';

export function PackDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pack, setPack] = useState(null);
  const [stickers, setStickers] = useState([]);

  useEffect(() => {
    loadPack();
    loadStickers();
  }, [id]);

  const loadPack = async () => {
    const p = await db.packs.get(Number(id));
    setPack(p);
  };

  const loadStickers = async () => {
    const list = await db.stickers.where('packId').equals(Number(id)).sortBy('order');
    setStickers(list);
  };

  const setTrayIcon = async (stickerData) => {
    await db.packs.update(Number(id), { trayImage: stickerData });
    loadPack();
  };

  const removeSticker = async (stickerId, e) => {
    e.stopPropagation();
    if (confirm('Excluir figurinha?')) {
      await db.stickers.delete(stickerId);
      loadStickers();
    }
  };

  const shareSticker = async (stickerData, e) => {
    e.stopPropagation();
    if (!navigator.share) {
      alert('Compartilhamento não suportado. Use um navegador moderno (Safari no iPhone ou Chrome no Android).');
      return;
    }

    try {
      // Create a blob from base64
      const response = await fetch(stickerData);
      const blob = await response.blob();
      const file = new File([blob], 'sticker.webp', { type: 'image/webp' });

      // Check if files can be shared
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Nova Figurinha',
        });
      } else {
        alert('Seu navegador não permite compartilhar arquivos diretamente.');
      }
    } catch (err) {
      console.error('Erro ao compartilhar:', err);
    }
  };

  const exportPack = async () => {
    if (stickers.length === 0) return alert('Adicione figurinhas primeiro!');
    
    const zip = new JSZip();
    const contents = {
       "identifier": pack.id.toString(),
       "name": pack.name,
       "publisher": pack.author,
       "tray_image_file": "tray_icon.png",
       "image_data_version": 1,
       "avoid_cache": true,
       "stickers": stickers.map((s, i) => ({
         "image_file": `${i}.webp`,
         "emojis": ["📦"]
       }))
    };

    zip.file('contents.json', JSON.stringify(contents, null, 2));
    
    // Add Tray Icon (use first sticker if none)
    const trayBase64 = pack.trayImage || stickers[0].data;
    zip.file('tray_icon.png', trayBase64.split(',')[1], {base64: true});

    // Add Stickers
    stickers.forEach((s, i) => {
      zip.file(`${i}.webp`, s.data.split(',')[1], {base64: true});
    });

    const content = await zip.generateAsync({type: "blob"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(content);
    link.download = `${pack.name.replace(/\s+/g, '_')}.wastickers`;
    link.click();
  };

  if (!pack) return <div className="p-8 text-center text-text-secondary">Carregando pack...</div>;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-center gap-4">
        <button onClick={() => navigate('/')} className="p-2 hover:bg-white/5 rounded-full text-text-secondary"><ArrowLeft /></button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold flex items-center gap-2">{pack.name} <span className="p-1 px-2 border border-accent/20 text-[10px] text-accent rounded-full font-normal">PACK</span></h1>
          <p className="text-text-secondary text-sm flex items-center gap-1">por {pack.author} • {stickers.length}/30 figurinhas</p>
        </div>
        <button onClick={exportPack} className="btn-primary flex items-center gap-2 px-4 text-sm">
          <Download size={18} /> Exportar
        </button>
      </header>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
        {stickers.map((s, index) => (
          <motion.div 
            key={s.id} 
            layoutId={s.id}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="aspect-square bg-white/5 rounded-xl border border-white/5 relative group cursor-pointer overflow-hidden p-2"
            onClick={() => navigate(`/editor/${id}/${s.id}`)}
          >
            <img src={s.data} alt={`Sticker ${index}`} className="w-full h-full object-contain" />
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-wrap items-center justify-center gap-1.5 p-1">
              <button 
                onClick={(e) => { e.stopPropagation(); setTrayIcon(s.data); }}
                className="p-2 bg-accent text-white rounded-lg hover:bg-accent-hover transform active:scale-90 transition-transform"
                title="Símbolo do Pack"
              >
                <LayoutGrid size={14} />
              </button>
              <button 
                onClick={(e) => shareSticker(s.data, e)}
                className="p-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transform active:scale-90 transition-transform"
                title="Enviar p/ WhatsApp"
              >
                <Share2 size={14} />
              </button>
              <button 
                onClick={(e) => removeSticker(s.id, e)}
                className="p-2 bg-danger text-white rounded-lg hover:bg-red-600 transform active:scale-90 transition-transform"
              >
                <Trash2 size={14} />
              </button>
            </div>
            {pack.trayImage === s.data && (
              <div className="absolute top-1 left-1 bg-accent text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">ÍCONE</div>
            )}
          </motion.div>
        ))}

        {stickers.length < 30 && (
          <button 
            onClick={() => navigate(`/editor/${id}`)}
            className="aspect-square border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center text-text-secondary hover:border-accent/40 hover:text-accent transition-colors gap-2"
          >
             <Plus size={24} />
             <span className="text-[10px] uppercase font-bold tracking-wider">Novo</span>
          </button>
        )}
      </div>

      {stickers.length === 0 && (
        <div className="flex flex-col items-center justify-center p-20 glass-card bg-transparent border-white/5 opacity-50">
          <ImageIcon size={48} className="mb-4 text-text-secondary" />
          <p className="text-sm">Seu pack está vazio. Comece a criar!</p>
        </div>
      )}
    </div>
  );
}
