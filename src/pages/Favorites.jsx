import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchQuotes } from '../api/stock.js'
import useFavoritesStore from '../stores/favoritesStore.js'
import { Button, Spin, Card, Row, Col, Tag, Empty, message } from 'antd'
import { DeleteOutlined, ReloadOutlined } from '@ant-design/icons'

function Favorites() {
  const navigate = useNavigate()
  const { favorites, removeFavorite } = useFavoritesStore()
  const [quotes, setQuotes] = useState([])
  const [loading, setLoading] = useState(false)

  const loadQuotes = useCallback(async () => {
    if (favorites.length === 0) {
      setQuotes([])
      return
    }
    setLoading(true)
    const secids = favorites.map(f => f.secid)
    const data = await fetchQuotes(secids)
    // 按自选股顺序排列
    const ordered = secids.map(sid => data.find(d => d.code === sid)).filter(Boolean)
    setQuotes(ordered)
    setLoading(false)
  }, [favorites])

  useEffect(() => {
    loadQuotes()
  }, [loadQuotes])

  const colorVal = (v) => {
    if (!v || v === '-') return '#999'
    return Number(v) >= 0 ? '#E60012' : '#00AB55'
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>⭐ 我的自选股</h2>
        <Button
          type="text"
          icon={<ReloadOutlined />}
          onClick={loadQuotes}
          loading={loading}
          size="small"
        >刷新</Button>
      </div>

      {loading ? (
        <div className="loading"><Spin /> 加载中...</div>
      ) : favorites.length === 0 ? (
        <Card style={{ borderRadius: 12, textAlign: 'center', padding: 40 }}>
          <Empty
            description="还没有添加自选股哦~"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
          <div style={{ marginTop: 16, color: '#999', fontSize: 13 }}>
            前往首页，点击股票右上角的 ⭐ 添加
          </div>
          <Button
            type="primary"
            danger
            style={{ marginTop: 12 }}
            onClick={() => navigate('/')}
          >去首页看看</Button>
        </Card>
      ) : (
        <>
          <div style={{ fontSize: 12, color: '#999', marginBottom: 8 }}>
            共 {favorites.length} 只自选股
          </div>
          {quotes.map((stock, i) => (
            <Card
              key={stock.code || i}
              size="small"
              hoverable
              style={{ marginBottom: 8, borderRadius: 10 }}
              onClick={() => navigate(`/stock/${stock.code}`)}
              bodyStyle={{ padding: '12px 16px' }}
            >
              <Row align="middle" justify="space-between">
                <Col flex="auto">
                  <div style={{ fontSize: 15, fontWeight: 600, color: '#333' }}>{stock.name}</div>
                  <div style={{ fontSize: 12, color: '#999', marginTop: 2 }}>
                    {stock.code}
                    <Tag style={{ marginLeft: 6, fontSize: 10 }}>{stock.board}</Tag>
                  </div>
                </Col>
                <Col style={{ textAlign: 'right' }}>
                  <div className="price-mid" style={{ color: colorVal(stock.price) }}>
                    {stock.price || '-'}
                  </div>
                </Col>
                <Col style={{ textAlign: 'right', minWidth: 80, marginLeft: 12 }}>
                  <div style={{
                    background: colorVal(stock.changePercent),
                    color: '#fff',
                    borderRadius: 6,
                    padding: '4px 10px',
                    fontSize: 13,
                    fontWeight: 600,
                  }}>
                    {stock.changePercent !== '-' && Number(stock.changePercent) >= 0 ? '+' : ''}
                    {stock.changePercent}
                    {stock.changePercent !== '-' ? '%' : ''}
                  </div>
                  <div style={{ fontSize: 11, color: colorVal(stock.change), marginTop: 2 }}>
                    {stock.change !== '-' && Number(stock.change) >= 0 ? '+' : ''}
                    {stock.change}
                  </div>
                </Col>
                <Col>
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={(e) => {
                      e.stopPropagation()
                      const favItem = favorites.find(f => f.secid === stock.code)
                      if (favItem) {
                        removeFavorite(favItem.secid)
                        message.success('已删除')
                      }
                    }}
                    style={{ marginLeft: 4 }}
                  />
                </Col>
              </Row>
            </Card>
          ))}
        </>
      )}
    </div>
  )
}

export default Favorites