import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import { getPacks, addPack, deletePack, getStickersByPack, deleteSticker } from './db';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { EditorPage } from './pages/EditorPage';
import { PackDetail } from './pages/PackDetail';

function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/pack/:id" element={<PackDetail />} />
          <Route path="/editor/:packId/:stickerId?" element={<EditorPage />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;
