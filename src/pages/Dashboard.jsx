import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../db';
import { Plus, Folder, Trash2, ChevronRight, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function Dashboard() {
  const [packs, setPacks] = useState([]);
  const [isNewPackModalOpen, setIsNewPackModalOpen] = useState(false);
  const [newPackData, setNewPackData] = useState({ name: '', author: '' });
  const navigate = useNavigate();

  useEffect(() => {
    loadPacks();
  }, []);

  const loadPacks = async () => {
    const list = await db.packs.toArray();
    setPacks(list);
  };

  const createPack = async () => {
    if (!newPackData.name) return;
    const id = await db.packs.add({
      ...newPackData,
      createdAt: new Date(),
      trayImage: null
    });
    setIsNewPackModalOpen(false);
    loadPacks();
    navigate(`/pack/${id}`);
  };

  const deletePackById = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Tem certeza que deseja excluir este pack?')) return;
    await db.stickers.where('packId').equals(id).delete();
    await db.packs.delete(id);
    loadPacks();
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1 mb-4">
        <h1 className="text-3xl font-bold gradient-text">Meus Packs</h1>
        <p className="text-text-secondary text-sm">Gerencie suas figurinhas para WhatsApp.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {packs.map((pack) => (
          <motion.div 
            key={pack.id} 
            whileHover={{ scale: 1.02 }} 
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate(`/pack/${pack.id}`)}
            className="glass-card p-5 flex items-center gap-4 cursor-pointer group hover:border-[#7c4dff44] overflow-hidden relative"
          >
            <div className="w-16 h-16 bg-[#1f1f2e] rounded-xl flex items-center justify-center overflow-hidden border border-white/5">
              {pack.trayImage ? (
                <img src={pack.trayImage} alt="Tray" className="w-full h-full object-contain" />
              ) : (
                <Folder className="text-text-secondary group-hover:text-accent" size={28} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-lg truncate mb-1">{pack.name}</h3>
              <div className="flex items-center gap-2 text-text-secondary text-sm">
                <User size={14} />
                <span>{pack.author}</span>
              </div>
            </div>
            <button 
              onClick={(e) => deletePackById(pack.id, e)} 
              className="p-2 text-text-secondary opacity-0 group-hover:opacity-100 hover:text-danger hover:bg-danger/10 rounded-lg transition-all"
            >
              <Trash2 size={18} />
            </button>
            <ChevronRight className="text-text-secondary group-hover:translate-x-1 transition-transform" />
          </motion.div>
        ))}

        <button 
          onClick={() => setIsNewPackModalOpen(true)}
          className="border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center p-8 text-text-secondary hover:border-accent/40 hover:text-accent transition-colors gap-2"
        >
          <div className="p-3 bg-white/5 rounded-full"><Plus /></div>
          <span className="font-bold">Criar Novo Pack</span>
        </button>
      </div>

      <AnimatePresence>
        {isNewPackModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="glass-card p-8 w-full max-w-sm flex flex-col gap-4"
              style={{ backgroundColor: '#14141e' }}
            >
              <h2 className="text-xl font-bold mb-2">Novo Pack</h2>
              <div className="flex flex-col gap-4">
                <input 
                  placeholder="Nome do Pack" 
                  className="bg-[#0a0a0f] border border-white/5 rounded-xl p-3 outline-none focus:border-accent transition-all text-white"
                  value={newPackData.name}
                  onChange={(e) => setNewPackData({...newPackData, name: e.target.value})}
                />
                <input 
                  placeholder="Autor" 
                  className="bg-[#0a0a0f] border border-white/5 rounded-xl p-3 outline-none focus:border-accent transition-all text-white"
                  value={newPackData.author}
                  onChange={(e) => setNewPackData({...newPackData, author: e.target.value})}
                />
                <div className="flex gap-2 mt-2">
                  <button className="flex-1 btn-secondary" onClick={() => setIsNewPackModalOpen(false)}>Cancelar</button>
                  <button className="flex-1 btn-primary" onClick={createPack}>Criar Pack</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
