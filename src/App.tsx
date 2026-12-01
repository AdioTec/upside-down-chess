import { HashRouter, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import LocalGame from './pages/LocalGame'
import OnlineGame from './pages/OnlineGame'

// Hash routing keeps every link working on static hosting (GitHub Pages) with no server rewrites.
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/local/:variant" element={<LocalGame />} />
        <Route path="/g/:id" element={<OnlineGame />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </HashRouter>
  )
}
