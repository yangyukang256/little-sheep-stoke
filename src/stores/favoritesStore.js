import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// 自选股存储（自动保存到浏览器本地）
const useFavoritesStore = create(
  persist(
    (set, get) => ({
      // 自选股列表，存储 { code, name, secid }
      favorites: [],

      // 添加自选股
      addFavorite: (stock) => {
        const { favorites } = get()
        // 避免重复添加
        if (favorites.some(f => f.secid === stock.secid)) return
        set({ favorites: [...favorites, stock] })
      },

      // 删除自选股
      removeFavorite: (secid) => {
        const { favorites } = get()
        set({ favorites: favorites.filter(f => f.secid !== secid) })
      },

      // 检查是否已收藏
      isFavorite: (secid) => {
        return get().favorites.some(f => f.secid === secid)
      },

      // 切换收藏状态
      toggleFavorite: (stock) => {
        const { favorites, isFavorite } = get()
        if (isFavorite(stock.secid)) {
          set({ favorites: favorites.filter(f => f.secid !== stock.secid) })
        } else {
          set({ favorites: [...favorites, stock] })
        }
      },
    }),
    {
      name: 'sheep-stock-favorites', // localStorage 的 key
    }
  )
)

export default useFavoritesStore