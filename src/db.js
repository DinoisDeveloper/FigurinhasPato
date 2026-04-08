import Dexie from 'dexie';

export const db = new Dexie('StickerMakerDB');

db.version(1).stores({
  packs: '++id, name, author',
  stickers: '++id, packId, order'
});

export const addPack = async (name, author) => {
  return await db.packs.add({
    name,
    author,
    trayImage: null, // Base64 of tray icon (512x512 recommended)
    createdAt: new Date()
  });
};

export const getPacks = async () => {
  return await db.packs.toArray();
};

export const deletePack = async (id) => {
  await db.stickers.where('packId').equals(id).delete();
  await db.packs.delete(id);
};

export const addSticker = async (packId, data64) => {
  return await db.stickers.add({
    packId,
    data: data64,
    order: Date.now()
  });
};

export const getStickersByPack = async (packId) => {
  return await db.stickers.where('packId').equals(packId).sortBy('order');
};

export const deleteSticker = async (id) => {
  await db.stickers.delete(id);
};
