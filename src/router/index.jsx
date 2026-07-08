import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from '../App.jsx'
import Home from '../pages/Home.jsx'
import StockDetail from '../pages/StockDetail.jsx'
import Favorites from '../pages/Favorites.jsx'
import Ranking from '../pages/Ranking.jsx'

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Home />} />
          <Route path="stock/:secid" element={<StockDetail />} />
          <Route path="favorites" element={<Favorites />} />
          <Route path="ranking" element={<Ranking />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}