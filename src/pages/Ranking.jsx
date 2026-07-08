import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchRanking, toSecid } from '../api/stock.js'
import { Button, Spin, Card, Row, Col, Tag, Segmented, Select, Empty } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'

const RANK_TABS = [
  { value: 'f3_desc', label: '涨幅榜' },
  { value: 'f3_asc', label: '跌幅榜' },
  { value: 'f5_desc', label: '成交量榜' },
]

const BOARD_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: '主板', label: '主板' },
  { value: '创业板', label: '创业板' },
  { value: '科创板', label: '科创板' },
]

function Ranking() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('f3_desc')
  const [board, setBoard] = useState('all')
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [sortBy, order] = tab.split('_')
    const boardType = board === 'all' ? 'all' : board
    const data = await fetchRanking(boardType, sortBy, order)
    setList(data)
    setLoading(false)
  }, [tab, board])

  useEffect(() => {
    loadData()
  }, [loadData])

  const colorVal = (v) => {
    if (!v && v !== 0) return '#999'
    return Number(v) >= 0 ? '#E60012' : '#00AB55'
  }

  const tabLabelMap = {
    'f3_desc': '涨幅榜',
    'f3_asc': '跌幅榜',
    'f5_desc': '成交量榜',
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>🏆 {tabLabelMap[tab] || '排行榜'}</h2>
        <Button
          type="text"
          icon={<ReloadOutlined />}
          onClick={loadData}
          loading={loading}
          size="small"
        >刷新</Button>
      </div>

      {/* Tab 切换 */}
      <div style={{ marginBottom: 10 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={RANK_TABS}
          block
          size="small"
        />
      </div>

      {/* 板块筛选 */}
      <div style={{ marginBottom: 12 }}>
        <Select
          value={board}
          onChange={setBoard}
          options={BOARD_OPTIONS}
          size="small"
          style={{ width: 120 }}
        />
      </div>

      {/* 排行榜列表 */}
      {loading ? (
        <div className="loading"><Spin /> 加载中...</div>
      ) : list.length === 0 ? (
        <Card style={{ borderRadius: 12, padding: 40, textAlign: 'center' }}>
          <Empty description="暂无数据" />
        </Card>
      ) : (
        list.map((stock, i) => (
          <Card
            key={stock.code || i}
            size="small"
            hoverable
            style={{ marginBottom: 6, borderRadius: 10 }}
            onClick={() => navigate(`/stock/${stock.code}`)}
            bodyStyle={{ padding: '10px 14px' }}
          >
            <Row align="middle" justify="space-between">
              <Col style={{ width: 30, textAlign: 'center' }}>
                <div style={{
                  width: 24, height: 24, borderRadius: 12,
                  background: i < 3 ? '#E60012' : '#f0f0f0',
                  color: i < 3 ? '#fff' : '#999',
                  lineHeight: '24px', fontSize: 12, fontWeight: 600,
                  margin: '0 auto',
                }}>
                  {i + 1}
                </div>
              </Col>
              <Col flex="auto" style={{ paddingLeft: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#333' }}>{stock.name}</div>
                <div style={{ fontSize: 11, color: '#999', marginTop: 1 }}>
                  {stock.code}
                </div>
              </Col>
              <Col style={{ textAlign: 'right', minWidth: 60 }}>
                <div className="price-mid" style={{ color: colorVal(stock.price), fontSize: 16 }}>
                  {stock.price || '-'}
                </div>
              </Col>
              <Col style={{ textAlign: 'right', minWidth: 70, marginLeft: 8 }}>
                <div style={{
                  background: colorVal(stock.changePercent),
                  color: '#fff',
                  borderRadius: 4,
                  padding: '3px 8px',
                  fontSize: 13,
                  fontWeight: 600,
                }}>
                  {stock.changePercent !== '-' && Number(stock.changePercent) >= 0 ? '+' : ''}
                  {stock.changePercent}
                  {stock.changePercent !== '-' ? '%' : ''}
                </div>
                {tab === 'f5_desc' && (
                  <div style={{ fontSize: 11, color: '#999', marginTop: 2 }}>
                    量: {stock.volume}
                  </div>
                )}
              </Col>
            </Row>
          </Card>
        ))
      )}
    </div>
  )
}

export default Ranking