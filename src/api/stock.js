import axios from 'axios'

// ========== 内存缓存（解决页面切换慢的问题） ==========
const cache = new Map()
const CACHE_TTL = 60000 // 60 秒

function getCache(key) {
  const item = cache.get(key)
  if (item && Date.now() - item.time < CACHE_TTL) return item.data
  return null
}

function setCache(key, data) {
  cache.set(key, { data, time: Date.now() })
}

// 当前日期
const TODAY = '20260708'

// ========== 市场指数 ==========
export const MARKET_INDICES = [
  { code: 'sh000001', name: '上证指数' },
  { code: 'sz399001', name: '深证成指' },
  { code: 'sz399006', name: '创业板指' },
]

// ========== 预设热门股票 ==========
export const HOT_STOCKS = [
  { code: 'sh600519', name: '贵州茅台', board: '主板' },
  { code: 'sh600036', name: '招商银行', board: '主板' },
  { code: 'sh601398', name: '工商银行', board: '主板' },
  { code: 'sh601318', name: '中国平安', board: '主板' },
  { code: 'sz300750', name: '宁德时代', board: '创业板' },
  { code: 'sz300760', name: '迈瑞医疗', board: '创业板' },
  { code: 'sz002594', name: '比亚迪', board: '主板' },
  { code: 'sz000858', name: '五粮液', board: '主板' },
  { code: 'sh688981', name: '中芯国际', board: '科创板' },
  { code: 'sh688111', name: '金山办公', board: '科创板' },
]

// ========== 工具函数 ==========

// 判断股票所属板块
export function getBoardByCode(code) {
  const s = String(code)
  if (s.startsWith('688')) return '科创板'
  if (s.startsWith('30')) return '创业板'
  if (s.startsWith('60') || s.startsWith('00')) return '主板'
  return '主板'
}

// 格式化成交量（股 → 手）
export function formatVolume(val) {
  if (val === null || val === undefined || val === '-') return '-'
  const v = Number(val)
  if (isNaN(v)) return '-'
  if (v >= 10000) return (v / 10000).toFixed(2) + '万手'
  return v.toFixed(0) + '手'
}

// 根据代码生成 secid（腾讯格式：sh/sz + 代码）
export function toSecid(code) {
  const s = String(code)
  if (s.startsWith('6') || s.startsWith('688')) return `sh${s}`
  return `sz${s}`
}

// ========== 腾讯财经 API（主力，最稳定） ==========

// 接口说明：https://qt.gtimg.cn/q=sh600519
// 返回文本：v_sh600519="1~贵州茅台~600519~1188.80~1206.91~1200.00~27365~...";
// 字段(0-based)：0=市场, 1=名称, 2=代码, 3=现价, 4=昨收, 5=今开, 6=成交量(手),
//               ... 31=涨跌额, 32=涨跌幅, 33=最高, 34=最低

async function fetchTencentQuotesRaw(secids) {
  const qStr = secids.join(',')
  const res = await axios.get(`/api-tc/q=${qStr}`, {
    timeout: 5000,
    responseType: 'text',
  })
  const text = res.data
  if (!text) return []

  const results = []
  for (const secid of secids) {
    const prefix = `v_${secid}="`
    const start = text.indexOf(prefix)
    if (start === -1) {
      console.warn(`腾讯API: 未找到 ${prefix}`)
      continue
    }
    const end = text.indexOf('";', start)
    if (end === -1) continue
    const dataStr = text.slice(start + prefix.length, end)
    const fields = dataStr.split('~')
    if (fields.length < 35) {
      console.warn(`腾讯API: ${secid} 字段不足(${fields.length})`)
      continue
    }

    const name = fields[1]
    const code = fields[2]
    const price = fields[3]
    const preClose = fields[4]
    const open = fields[5]
    const volumeHand = fields[6]
    const high = fields[33]
    const low = fields[34]

    // 计算涨跌幅和涨跌额
    const priceNum = parseFloat(price)
    const preCloseNum = parseFloat(preClose)
    let change = '-'
    let changePercent = '-'
    if (!isNaN(priceNum) && !isNaN(preCloseNum) && preCloseNum > 0) {
      const diff = priceNum - preCloseNum
      change = diff.toFixed(2)
      changePercent = ((diff / preCloseNum) * 100).toFixed(2)
    }

    results.push({
      code,
      name,
      price: price || '-',
      change,
      changePercent,
      high: high || '-',
      low: low || '-',
      open: open || '-',
      preClose: preClose || '-',
      volume: volumeHand ? formatVolume(parseFloat(volumeHand) * 100) : '-',
      volumeRaw: volumeHand || 0,
      board: getBoardByCode(code),
    })
  }
  return results
}

// 获取实时行情（批量）
export async function fetchQuotes(secids) {
  const cacheKey = 'quotes_' + [...secids].sort().join(',')
  const cached = getCache(cacheKey)
  if (cached) return cached

  // 先试腾讯
  try {
    const result = await fetchTencentQuotesRaw(secids)
    if (result.length > 0) {
      setCache(cacheKey, result)
      return result
    }
  } catch (e) {
    console.warn('腾讯API失败，切到东方财富:', e.message)
  }

  // 备用：东方财富
  try {
    const fields = 'f43,f44,f45,f46,f47,f50,f57,f58,f170,f169,f12,f14'
    const eastSecids = secids.map(s => s.replace('sh', '1.').replace('sz', '0.'))
    const res = await axios.get(`/api-quote/api/qt/stock/get`, {
      params: { secid: eastSecids.join(','), fields, invt: 2 },
      timeout: 5000,
    })
    if (res.data?.data) {
      const items = Array.isArray(res.data.data) ? res.data.data : [res.data.data]
      const result = items.filter(Boolean).map(item => ({
        code: item.f12,
        name: item.f14,
        price: item.f43 ? (item.f43 / 100).toFixed(2) : '-',
        high: item.f44 ? (item.f44 / 100).toFixed(2) : '-',
        low: item.f45 ? (item.f45 / 100).toFixed(2) : '-',
        open: item.f46 ? (item.f46 / 100).toFixed(2) : '-',
        preClose: item.f47 ? (item.f47 / 100).toFixed(2) : '-',
        change: item.f169 ? (item.f169 / 100).toFixed(2) : '-',
        changePercent: item.f170 ? (item.f170 / 100).toFixed(2) : '-',
        volume: item.f50 ? formatVolume(item.f50) : '-',
        volumeRaw: item.f50 || 0,
        board: getBoardByCode(item.f12),
      }))
      if (result.length > 0) {
        setCache(cacheKey, result)
        return result
      }
    }
  } catch (e) {
    console.warn('东方财富也失败，使用模拟数据:', e.message)
  }

  // 最后：模拟数据
  const result = secids.map(sid => {
    const code = sid.replace('sh', '').replace('sz', '')
    const mock = MOCK_QUOTES.find(m => m.code === code)
    return mock || null
  }).filter(Boolean)
  setCache(cacheKey, result)
  return result
}

// 获取单只股票行情
export async function fetchStockQuote(secid) {
  const results = await fetchQuotes([secid])
  return results[0] || null
}

// 获取 K 线数据（腾讯）
export async function fetchKLine(secid, klt = 101) {
  const cacheKey = `kline_${secid}_${klt}`
  const cached = getCache(cacheKey)
  if (cached) return cached

  try {
    // 腾讯 K 线 API
    const typeMap = { 101: 'day', 102: 'week', 103: 'month' }
    const type = typeMap[klt] || 'day'
    const res = await axios.get(`/api-tc-kline/appstock/app/kline/mkline`, {
      params: { param: `${secid},${type},,260,qfq` },
      timeout: 5000,
    })

    // 解析腾讯 K 线数据
    const data = res.data?.data?.[secid]
    const klineArr = data?.[type] || data?.qfq?.[type] || []
    if (klineArr.length > 0) {
      const result = klineArr.map(item => {
        // 格式: ["2025-07-01", "1580.00", "1590.00", "1575.00", "1588.00", "1187812", "1887600000"]
        // 日期, 开盘, 最高, 最低, 收盘, 成交量(手), 成交额
        return {
          date: item[0].replace(/-/g, ''),
          open: parseFloat(item[1]),
          high: parseFloat(item[2]),
          low: parseFloat(item[3]),
          close: parseFloat(item[4]),
          volume: parseFloat(item[5]) * 100, // 手 → 股
          amount: parseFloat(item[6]) || 0,
        }
      }).filter(d => d.date <= TODAY)
      if (result.length > 0) {
        setCache(cacheKey, result)
        return result
      }
    }
    throw new Error('No K-line data')
  } catch (err) {
    console.warn('腾讯K线失败，使用东方财富:', err.message)
  }

  // 备用：东方财富 K 线
  try {
    const eastSecid = secid.replace('sh', '1.').replace('sz', '0.')
    const res = await axios.get(`/api-his/api/qt/stock/kline/get`, {
      params: {
        secid: eastSecid, klt, fqt: 1,
        beg: '20250708', end: TODAY, lmt: 365,
      },
      timeout: 5000,
    })
    if (res.data?.data?.klines) {
      const result = res.data.data.klines.map(line => {
        const p = line.split(',')
        return {
          date: p[0], open: parseFloat(p[1]), close: parseFloat(p[2]),
          high: parseFloat(p[3]), low: parseFloat(p[4]),
          volume: parseFloat(p[5]), amount: parseFloat(p[6]) || 0,
        }
      })
      if (result.length > 0) {
        setCache(cacheKey, result)
        return result
      }
    }
  } catch (e) {
    console.warn('东方财富K线也失败，使用模拟数据:', e.message)
  }

  // 最后：模拟 K 线
  const code = secid.replace('sh', '').replace('sz', '')
  const mock = MOCK_QUOTES.find(m => m.code === code)
  let days = klt === 101 ? 250 : klt === 102 ? 52 : 12
  const result = generateMockKLine(mock?.price || 100, days)
  setCache(cacheKey, result)
  return result
}

// 获取市场指数
export async function fetchMarketIndices() {
  const cacheKey = 'market_indices'
  const cached = getCache(cacheKey)
  if (cached) return cached

  const secids = MARKET_INDICES.map(m => m.code)

  try {
    const result = await fetchTencentQuotesRaw(secids)
    if (result.length > 0) {
      const indices = result.map((item, i) => ({
        code: item.code,
        name: MARKET_INDICES[i]?.name || item.name,
        price: item.price,
        change: item.change,
        changePercent: item.changePercent,
      }))
      setCache(cacheKey, indices)
      return indices
    }
  } catch (e) {
    console.warn('腾讯指数失败:', e.message)
  }

  const result = MOCK_INDICES.map(m => ({ ...m }))
  setCache(cacheKey, result)
  return result
}

// 获取基本面
export async function fetchFundamentals(secid) {
  const cacheKey = `fund_${secid}`
  const cached = getCache(cacheKey)
  if (cached) return cached

  // 先用东方财富拿基本面
  try {
    const eastSecid = secid.replace('sh', '1.').replace('sz', '0.')
    const res = await axios.get(`/api-quote/api/qt/stock/get`, {
      params: {
        secid: eastSecid,
        fields: 'f43,f44,f45,f46,f47,f50,f57,f58,f170,f169,f20,f21,f12,f14',
      },
      timeout: 5000,
    })
    if (res.data?.data) {
      const d = res.data.data
      const cap = (v) => {
        if (!v) return '-'
        const n = Number(v)
        return isNaN(n) ? '-' : (n / 100000000).toFixed(2) + '亿'
      }
      const result = {
        name: d.f14, code: d.f12, price: d.f43 ? (d.f43 / 100).toFixed(2) : '-',
        totalMarketCap: cap(d.f20), circulatingMarketCap: cap(d.f21),
      }
      setCache(cacheKey, result)
      return result
    }
  } catch (e) {
    console.warn('基本面API失败:', e.message)
  }

  const code = secid.replace('sh', '').replace('sz', '')
  const mock = MOCK_QUOTES.find(m => m.code === code)
  if (!mock) return null
  const result = {
    name: mock.name, code: mock.code, price: mock.price,
    totalMarketCap: mock.board === '科创板' ? '2800.00亿' : '15000.00亿',
    circulatingMarketCap: mock.board === '科创板' ? '1200.00亿' : '12000.00亿',
  }
  setCache(cacheKey, result)
  return result
}

// 获取排行榜
export async function fetchRanking(boardType = 'all', sortBy = 'f3', order = 'desc', page = 1) {
  const cacheKey = `rank_${boardType}_${sortBy}_${order}_${page}`
  const cached = getCache(cacheKey)
  if (cached) return cached

  // 东方财富排行榜
  try {
    let fs = 'm:0+t:6,m:0+t:80,m:1+t:2,m:1+t:23'
    if (boardType === '主板') fs = 'm:0+t:6,m:1+t:2'
    else if (boardType === '创业板') fs = 'm:0+t:80'
    else if (boardType === '科创板') fs = 'm:1+t:23'

    const fields = 'f2,f3,f4,f5,f6,f12,f14,f15,f16,f17,f18'
    const po = order === 'desc' ? 0 : 1
    const res = await axios.get(`/api-quote/api/qt/clist/get`, {
      params: { fs, fl: fields, pn: page, pz: 20, po, np: 1, ut: 'bd1d9ddb04089700cf9c27f6f7426281', fields },
      timeout: 5000,
    })
    if (res.data?.data?.diff) {
      const result = res.data.data.diff.filter(Boolean).map(item => ({
        code: item.f12, name: item.f14, price: item.f2,
        changePercent: item.f3, change: item.f4, volume: formatVolume(item.f5),
        high: item.f15, low: item.f16, open: item.f17, preClose: item.f18,
        board: getBoardByCode(item.f12),
      }))
      setCache(cacheKey, result)
      return result
    }
  } catch (e) {
    console.warn('排行榜API失败，使用模拟数据:', e.message)
  }

  const result = generateMockRanking(boardType, sortBy, order)
  setCache(cacheKey, result)
  return result
}

// ========== 模拟数据（最后备用） ==========

const MOCK_QUOTES = [
  { code: '600519', name: '贵州茅台', price: '1588.50', change: '12.80', changePercent: '0.81', high: '1602.00', low: '1576.30', open: '1580.00', preClose: '1575.70', volume: '2.85万手', volumeRaw: 28500, board: '主板' },
  { code: '600036', name: '招商银行', price: '36.25', change: '-0.45', changePercent: '-1.23', high: '36.88', low: '36.10', open: '36.70', preClose: '36.70', volume: '35.80万手', volumeRaw: 358000, board: '主板' },
  { code: '601398', name: '工商银行', price: '7.82', change: '0.06', changePercent: '0.77', high: '7.88', low: '7.75', open: '7.76', preClose: '7.76', volume: '89.20万手', volumeRaw: 892000, board: '主板' },
  { code: '601318', name: '中国平安', price: '45.60', change: '-0.32', changePercent: '-0.70', high: '46.20', low: '45.30', open: '45.88', preClose: '45.92', volume: '42.50万手', volumeRaw: 425000, board: '主板' },
  { code: '300750', name: '宁德时代', price: '218.00', change: '5.60', changePercent: '2.64', high: '220.50', low: '213.20', open: '215.00', preClose: '212.40', volume: '15.60万手', volumeRaw: 156000, board: '创业板' },
  { code: '300760', name: '迈瑞医疗', price: '286.30', change: '-2.10', changePercent: '-0.73', high: '290.00', low: '284.80', open: '288.40', preClose: '288.40', volume: '4.20万手', volumeRaw: 42000, board: '创业板' },
  { code: '002594', name: '比亚迪', price: '268.50', change: '3.20', changePercent: '1.21', high: '272.00', low: '265.60', open: '266.00', preClose: '265.30', volume: '9.80万手', volumeRaw: 98000, board: '主板' },
  { code: '000858', name: '五粮液', price: '145.20', change: '-1.60', changePercent: '-1.09', high: '148.80', low: '144.50', open: '146.80', preClose: '146.80', volume: '11.20万手', volumeRaw: 112000, board: '主板' },
  { code: '688981', name: '中芯国际', price: '56.80', change: '1.20', changePercent: '2.16', high: '57.50', low: '55.60', open: '55.80', preClose: '55.60', volume: '24.50万手', volumeRaw: 245000, board: '科创板' },
  { code: '688111', name: '金山办公', price: '285.00', change: '-3.50', changePercent: '-1.21', high: '290.80', low: '283.20', open: '288.50', preClose: '288.50', volume: '3.20万手', volumeRaw: 32000, board: '科创板' },
]

const MOCK_INDICES = [
  { code: 'sh000001', name: '上证指数', price: '3156.78', change: '+15.43', changePercent: '0.49' },
  { code: 'sz399001', name: '深证成指', price: '10423.56', change: '-32.18', changePercent: '-0.31' },
  { code: 'sz399006', name: '创业板指', price: '2156.89', change: '+8.56', changePercent: '0.40' },
]

function generateMockKLine(basePrice = 100, days = 250) {
  const data = []
  let price = basePrice
  const endDate = new Date(2026, 6, 8)
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(endDate)
    date.setDate(date.getDate() - i)
    const change = (Math.random() - 0.48) * basePrice * 0.04
    const open = price
    const close = price + change
    const high = Math.max(open, close) + Math.random() * basePrice * 0.02
    const low = Math.min(open, close) - Math.random() * basePrice * 0.02
    data.push({
      date: date.toISOString().split('T')[0].replace(/-/g, ''),
      open: parseFloat(open.toFixed(2)),
      close: parseFloat(close.toFixed(2)),
      high: parseFloat(high.toFixed(2)),
      low: parseFloat(low.toFixed(2)),
      volume: Math.floor(Math.random() * 50000 + 5000),
    })
    price = close
  }
  return data
}

function generateMockRanking(boardType, sortBy, order) {
  const stocks = [
    { name: '宁德时代', code: '300750', price: '218.00', change: '5.60', changePercent: '2.64', volume: '15.60万手', board: '创业板' },
    { name: '中芯国际', code: '688981', price: '56.80', change: '1.20', changePercent: '2.16', volume: '24.50万手', board: '科创板' },
    { name: '比亚迪', code: '002594', price: '268.50', change: '3.20', changePercent: '1.21', volume: '9.80万手', board: '主板' },
    { name: '贵州茅台', code: '600519', price: '1588.50', change: '12.80', changePercent: '0.81', volume: '2.85万手', board: '主板' },
    { name: '工商银行', code: '601398', price: '7.82', change: '0.06', changePercent: '0.77', volume: '89.20万手', board: '主板' },
    { name: '招商银行', code: '600036', price: '36.25', change: '-0.45', changePercent: '-1.23', volume: '35.80万手', board: '主板' },
    { name: '金山办公', code: '688111', price: '285.00', change: '-3.50', changePercent: '-1.21', volume: '3.20万手', board: '科创板' },
    { name: '五粮液', code: '000858', price: '145.20', change: '-1.60', changePercent: '-1.09', volume: '11.20万手', board: '主板' },
    { name: '迈瑞医疗', code: '300760', price: '286.30', change: '-2.10', changePercent: '-0.73', volume: '4.20万手', board: '创业板' },
    { name: '中国平安', code: '601318', price: '45.60', change: '-0.32', changePercent: '-0.70', volume: '42.50万手', board: '主板' },
    { name: '药明康德', code: '603259', price: '56.20', change: '3.80', changePercent: '7.25', volume: '32.00万手', board: '主板' },
    { name: '阳光电源', code: '300274', price: '89.50', change: '5.20', changePercent: '6.17', volume: '28.00万手', board: '创业板' },
    { name: '北方华创', code: '002371', price: '345.00', change: '18.50', changePercent: '5.67', volume: '8.50万手', board: '主板' },
    { name: '华大九天', code: '301269', price: '108.60', change: '5.40', changePercent: '5.23', volume: '4.20万手', board: '创业板' },
    { name: '寒武纪', code: '688256', price: '186.30', change: '-12.50', changePercent: '-6.29', volume: '16.80万手', board: '科创板' },
    { name: '隆基绿能', code: '601012', price: '22.80', change: '-1.35', changePercent: '-5.59', volume: '89.00万手', board: '主板' },
    { name: '天齐锂业', code: '002466', price: '42.30', change: '-2.20', changePercent: '-4.94', volume: '52.00万手', board: '主板' },
    { name: '中微公司', code: '688012', price: '158.00', change: '-7.20', changePercent: '-4.36', volume: '7.20万手', board: '科创板' },
    { name: '亿纬锂能', code: '300014', price: '52.80', change: '2.60', changePercent: '5.18', volume: '31.00万手', board: '创业板' },
    { name: '恒瑞医药', code: '600276', price: '48.60', change: '1.80', changePercent: '3.85', volume: '48.00万手', board: '主板' },
  ]
  let filtered = boardType === 'all' ? stocks : stocks.filter(s => s.board === boardType)
  if (sortBy === 'f3') {
    filtered.sort((a, b) => order === 'desc' ? parseFloat(b.changePercent) - parseFloat(a.changePercent) : parseFloat(a.changePercent) - parseFloat(b.changePercent))
  } else if (sortBy === 'f5') {
    filtered.sort((a, b) => order === 'desc' ? parseFloat(b.volume) - parseFloat(a.volume) : parseFloat(a.volume) - parseFloat(b.volume))
  }
  return filtered
}