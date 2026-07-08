import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchMarketIndices, fetchQuotes, HOT_STOCKS } from '../api/stock.js'
import { Tabs, Spin, Button, Tag, Card, Row, Col } from 'antd'
import { ReloadOutlined, ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons'

const BOARDS = ['全部', '主板', '创业板', '科创板']

function Home() {
  const [indices, setIndices] = useState([])
  const [stocks, setStocks] = useState([])
  const [board, setBoard] = useState('全部')
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const loadData = useCallback(async () => {
    setLoading(true)
    const [idxData, quotes] = await Promise.all([
      fetchMarketIndices(),
      fetchQuotes(HOT_STOCKS.map(s => s.code)),
    ])
    setIndices(idxData)
    setStocks(quotes)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredStocks = board === '全部'
    ? stocks
    : stocks.filter(s => s.board === board)

  // 涨跌颜色
  const colorVal = (val) => {
    if (!val || val === '-') return '#999'
    return Number(val) >= 0 ? '#E60012' : '#00AB55'
  }

  return (
    <div>
      {/* 大盘指数 */}
      <div style={{ background: 'linear-gradient(135deg, #E60012 0%, #FF4D4F 100%)', borderRadius: 12, padding: 16, marginBottom: 12 }}>
        <Row gutter={[8, 8]}>
          {indices.map((idx, i) => (
            <Col span={8} key={i}>
              <div style={{ textAlign: 'center', color: '#fff' }}>
                <div style={{ fontSize: 12, opacity: 0.85, marginBottom: 4 }}>{idx.name}</div>
                <div style={{ fontSize: 20, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  {idx.price || '-'}
                </div>
                <div style={{ fontSize: 12, marginTop: 2, opacity: 0.9 }}>
                  {idx.changePercent !== '-' && Number(idx.changePercent) >= 0 ? '+' : ''}
                  {idx.changePercent}
                  {idx.changePercent !== '-' ? '%' : ''}
                </div>
              </div>
            </Col>
          ))}
        </Row>
      </div>

      {/* 操作栏 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {BOARDS.map(b => (
            <span
              key={b}
              className={`board-tag ${board === b ? 'active' : ''}`}
              onClick={() => setBoard(b)}
            >{b}</span>
          ))}
        </div>
        <Button
          type="text"
          icon={<ReloadOutlined />}
          onClick={loadData}
          loading={loading}
          size="small"
        >刷新</Button>
      </div>

      {/* 股票列表 */}
      {loading ? (
        <div className="loading"><Spin /> 加载中...</div>
      ) : (
        filteredStocks.map((stock, i) => (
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
            </Row>
          </Card>
        ))
      )}

      {!loading && filteredStocks.length === 0 && (
        <div className="loading">暂无数据</div>
      )}
    </div>
  )
}

export default Home