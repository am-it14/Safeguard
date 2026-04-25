import { BrowserRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import { Shield, Scan } from 'lucide-react';
import SafeWalk from './pages/SafeWalk';
import ProfileScan from './pages/ProfileScan';
import Home from './pages/Home';
import './index.css';

function Navbar() {
  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand">
          <div className="brand-icon">🛡️</div>
          <span className="brand-name">SafeGuard AI</span>
        </NavLink>
        <div className="nav-tabs">
          <NavLink to="/safewalk" className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}>
            <Shield size={15} />
            SafeWalk
          </NavLink>
          <NavLink to="/profilescan" className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}>
            <Scan size={15} />
            ProfileScan
          </NavLink>
        </div>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-layout">
        <Navbar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/safewalk" element={<SafeWalk />} />
            <Route path="/profilescan" element={<ProfileScan />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
