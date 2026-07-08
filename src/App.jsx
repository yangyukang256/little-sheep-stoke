import { Outlet, useLocation, useNavigate } from 'react-router-dom'

const navItems = [
  { path: '/', label: '首页', icon: '🏠' },
  { path: '/favorites', label: '自选股', icon: '⭐' },
  { path: '/ranking', label: '排行榜', icon: '🏆' },
]

function App() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>🐑 小羊股票通</h1>
      </header>

      <main style={styles.main}>
        <Outlet />
      </main>

      <nav style={styles.nav}>
        {navItems.map(item => {
          const isActive = location.pathname === item.path
          return (
            <button
              key={item.path}
              style={{
                ...styles.navBtn,
                color: isActive ? '#E60012' : '#999',
                borderTop: isActive ? '2px solid #E60012' : '2px solid transparent',
              }}
              onClick={() => navigate(item.path)}
            >
              <span style={{ fontSize: 20 }}>{item.icon}</span>
              <span style={{ fontSize: 11, marginTop: 2 }}>{item.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background: '#F5F6FA',
  },
  header: {
    background: '#E60012',
    color: '#fff',
    padding: '12px 16px',
    textAlign: 'center',
    position: 'sticky',
    top: 0,
    zIndex: 100,
  },
  title: {
    margin: 0,
    fontSize: 18,
    fontWeight: 600,
  },
  main: {
    flex: 1,
    padding: '12px 12px 70px',
    overflowY: 'auto',
  },
  nav: {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    background: '#fff',
    display: 'flex',
    justifyContent: 'space-around',
    padding: '6px 0',
    borderTop: '1px solid #eee',
    zIndex: 100,
  },
  navBtn: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '4px 0',
    fontSize: 12,
  },
}

export default App