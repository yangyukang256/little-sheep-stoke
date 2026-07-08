import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { fetchStockQuote, fetchKLine, fetchFundamentals, toSecid } from '../api/stock.js'
import useFavoritesStore from '../stores/favoritesStore.js'
import { Button, Spin, Card, Row, Col, Tag, message } from 'antd'
import { ArrowLeftOutlined, StarFilled, StarOutlined } from '@ant-design/icons'
import ReactECharts from 'echarts-for-react'

const KLINE_TYPES = [
  { key: 101, label: '日K' },
  { key: 102, label: '周K' },
  { key: 103, label: '月K' },
]

function StockDetail() {
  const { secid } = useParams()
  const navigate = useNavigate()
  const { isFavorite, addFavorite, removeFavorite, toggleFavorite } = useFavoritesStore()
  const [quote, setQuote] = useState(null)
  const [klineData, setKlineData] = useState([])
  const [fundamentals, setFundamentals] = useState(null)
  const [klineType, setKlineType] = useState(101)
  const [loading, setLoading] = useState(true)
  const [chartLoading, setChartLoading] = useState(true)
  const chartRef = useRef(null)

  const fullSecid = secid.includes('.') ? secid : toSecid(secid)

  const loadData = useCallback(async () => {
    setLoading(true)
    const q = await fetchStockQuote(fullSecid)
    setQuote(q)
    setLoading(false)

    // 加载基本面
    const fund = await fetchFundamentals(fullSecid)
    if (fund) setFundamentals(fund)
  }, [fullSecid])

  const loadKLine = useCallback(async (klt) => {
    setChartLoading(true)
    const data = await fetchKLine(fullSecid, klt)
    setKlineData(data)
    setChartLoading(false)
  }, [fullSecid])

  useEffect(() => {
    loadData()
    loadKLine(klineType)
  }, [loadData, loadKLine, klineType])

  useEffect(() => {
    setKlineType(101)
  }, [secid])

  const fav = isFavorite(fullSecid)

  // 涨跌颜色
  const colorVal = (v) => {
    if (!v || v === '-') return '#999'
    return Number(v) >= 0 ? '#E60012' : '#00AB55'
  }

  // 构建 ECharts option
  const getChartOption = () => {
    if (!klineData.length) return {}

    const dates = klineData.map(d => d.date)
    const ohlc = klineData.map(d => [d.open, d.close, d.low, d.high])
    const volumes = klineData.map(d => d.volume || 0)
    const volumeColors = klineData.map(d =>
      d.close >= d.open ? '#E60012' : '#00AB55'
    )

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
        backgroundColor: 'rgba(255,255,255,0.95)',
        borderColor: '#ddd',
        borderWidth: 1,
        textStyle: { fontSize: 12, color: '#333' },
        formatter: function (params) {
          const dataIndex = params[0].dataIndex
          const d = klineData[dataIndex]
          if (!d) return ''
          let html = `<div style="font-size:13px;font-weight:600;margin-bottom:6px">${d.date}</div>`
          html += `开盘: ${d.open.toFixed(2)}<br/>`
          html += `收盘: ${d.close.toFixed(2)}<br/>`
          html += `最高: ${d.high.toFixed(2)}<br/>`
          html += `最低: ${d.low.toFixed(2)}<br/>`
          html += `成交量: ${d.volume ? (d.volume / 10000).toFixed(0) + '万' : '-'}`
          return html
        }
      },
      grid: [
        { left: '8%', right: '8%', top: '8%', height: '60%' },
        { left: '8%', right: '8%', top: '78%', height: '15%' },
      ],
      xAxis: [
        {
          type: 'category',
          data: dates,
          axisLine: { lineStyle: { color: '#eee' } },
          axisLabel: { fontSize: 10, color: '#999', interval: 'auto' },
          splitLine: { show: false },
        },
        {
          type: 'category',
          gridIndex: 1,
          data: dates,
          axisLabel: { show: false },
          axisLine: { show: false },
          splitLine: { show: false },
        },
      ],
      yAxis: [
        {
          type: 'value',
          scale: true,
          splitLine: { lineStyle: { color: '#f0f0f0', type: 'dashed' } },
          axisLabel: { fontSize: 10, color: '#999' },
        },
        {
          type: 'value',
          gridIndex: 1,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: '#999' },
        },
      ],
      series: [
        {
          type: 'candlestick',
          data: ohlc,
          itemStyle: {
            color: '#00AB55',
            color0: '#E60012',
            borderColor: '#00AB55',
            borderColor0: '#E60012',
          },
          markLine: {
            silent: true,
            data: [
              { type: 'average', name: '均价', label: { fontSize: 10, color: '#999' } }
            ],
            lineStyle: { color: '#999', type: 'dashed', opacity: 0.5 },
          },
        },
        {
          type: 'bar',
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: volumes.map((v, i) => ({
            value: v,
            itemStyle: { color: volumeColors[i] },
          })),
        },
      ],
      dataZoom: [
        { type: 'inside', start: 70, end: 100 },
        { type: 'slider', start: 70, end: 100, height: 10, bottom: 2, borderColor: '#eee', fillerColor: 'rgba(230,0,18,0.1)', handleSize: 0 },
      ],
    }
  }

  return (
    <div>
      {/* 顶部导航 */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ marginRight: 8 }} />
        <div style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>
          {quote?.name || '加载中...'}
          {quote?.code && <Tag style={{ marginLeft: 8, fontSize: 10 }}>{quote.code}</Tag>}
        </div>
        <Button
          type="text"
          icon={fav ? <StarFilled style={{ color: '#FAAD14' }} /> : <StarOutlined />}
          onClick={() => {
            toggleFavorite({ secid: fullSecid, name: quote?.name, code: quote?.code })
            message.success(fav ? '已移除自选' : '已添加自选')
          }}
        />
      </div>

      {loading ? (
        <div className="loading"><Spin size="large" /></div>
      ) : quote ? (
        <>
          {/* 行情卡片 */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 8 }}>
              <span className="price-large" style={{ color: colorVal(quote.price) }}>
                {quote.price || '-'}
              </span>
              <span style={{ fontSize: 16, fontWeight: 600, color: colorVal(quote.changePercent) }}>
                {quote.changePercent !== '-' && Number(quote.changePercent) >= 0 ? '+' : ''}{quote.changePercent}
                {quote.changePercent !== '-' ? '%' : ''}
              </span>
              <span style={{ fontSize: 14, color: colorVal(quote.change) }}>
                {quote.change !== '-' && Number(quote.change) >= 0 ? '+' : ''}{quote.change}
              </span>
            </div>
            <Row gutter={16}>
              <Col span={8}><div style={labelStyle}>最高</div><div style={valStyle}>{quote.high || '-'}</div></Col>
              <Col span={8}><div style={labelStyle}>最低</div><div style={valStyle}>{quote.low || '-'}</div></Col>
              <Col span={8}><div style={labelStyle}>开盘</div><div style={valStyle}>{quote.open || '-'}</div></Col>
              <Col span={8}><div style={labelStyle}>昨收</div><div style={valStyle}>{quote.preClose || '-'}</div></Col>
              <Col span={8}><div style={labelStyle}>成交量</div><div style={valStyle}>{quote.volume || '-'}</div></Col>
              <Col span={8}><div style={labelStyle}>板块</div><div style={valStyle}><Tag color="blue">{quote.board}</Tag></div></Col>
            </Row>
          </div>

          {/* K 线图 */}
          <div className="card" style={{ padding: '10px 8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, padding: '0 8px' }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#333' }}>K 线图</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {KLINE_TYPES.map(kt => (
                  <Button
                    key={kt.key}
                    type={klineType === kt.key ? 'primary' : 'default'}
                    size="small"
                    danger={klineType === kt.key}
                    onClick={() => setKlineType(kt.key)}
                    style={{ fontSize: 12 }}
                  >{kt.label}</Button>
                ))}
              </div>
            </div>
            {chartLoading ? (
              <div className="loading"><Spin /> 加载K线...</div>
            ) : klineData.length > 0 ? (
              <ReactECharts
                ref={chartRef}
                option={getChartOption()}
                style={{ height: 380, width: '100%' }}
                notMerge
              />
            ) : (
              <div className="loading">暂无K线数据</div>
            )}
          </div>

          {/* 基本面卡片 */}
          <div className="card">
            <div style={{ fontSize: 14, fontWeight: 600, color: '#333', marginBottom: 10 }}>📋 基本面</div>
            <Row gutter={[16, 10]}>
              <Col span={12}>
                <div style={labelStyle}>总市值</div>
                <div style={valStyle}>{fundamentals?.totalMarketCap || '-'}</div>
              </Col>
              <Col span={12}>
                <div style={labelStyle}>流通市值</div>
                <div style={valStyle}>{fundamentals?.circulatingMarketCap || '-'}</div>
              </Col>
              <Col span={12}>
                <div style={labelStyle}>所属板块</div>
                <div style={valStyle}>{quote.board || '-'}</div>
              </Col>
              <Col span={12}>
                <div style={labelStyle}>股票代码</div>
                <div style={valStyle}>{quote.code || '-'}</div>
              </Col>
            </Row>
          </div>
        </>
      ) : (
        <div className="loading">获取数据失败，请稍后重试</div>
      )}
    </div>
  )
}

const labelStyle = { fontSize: 12, color: '#999', marginBottom: 2 }
const valStyle = { fontSize: 14, fontWeight: 500, color: '#333' }

export default StockDetail