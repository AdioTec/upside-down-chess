import { HashRouter, Route, Routes, useParams } from 'react-router-dom'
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
        <Route path="/g/:id" element={<OnlineGameRoute />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </HashRouter>
  )
}

// A rematch moves the URL to a new game id. Keying on the id gives the new game a
// fresh page (board, clocks, premoves, game-over screen) instead of reusing the old one.
function OnlineGameRoute() {
  const { id } = useParams()
  return <OnlineGame key={id} />
}
