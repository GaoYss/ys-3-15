import { ArrowLeft, BarChart3, Clock, PieChart } from 'lucide-react'
import { useMemo, useState } from 'react'

import { api } from '../api/client.js'
import { licenseTypes } from '../api/options.js'
import { EmptyState } from '../components/EmptyState.jsx'
import { MetricCard } from '../components/MetricCard.jsx'
import { StatusBadge } from '../components/StatusBadge.jsx'

const WINDOWS = [
  { key: '30', label: '30天内到期', field: 'expiring_30d', tone: 'danger' },
  { key: '60', label: '60天内到期', field: 'expiring_60d', tone: 'warning' },
  { key: '90', label: '90天内到期', field: 'expiring_90d', tone: 'warning' },
]

export function StatsPage({ stats, licenses }) {
  const byType = stats?.by_type || {}
  const maxTypeCount = Math.max(1, ...Object.values(byType))
  const [activeWindow, setActiveWindow] = useState(null)
  const [drilldown, setDrilldown] = useState([])
  const [drilldownLoading, setDrilldownLoading] = useState(false)

  const filteredLicenses = useMemo(() => {
    if (!activeWindow) return []
    const days = Number(activeWindow)
    const prevDays = { '30': 0, '60': 30, '90': 60 }[activeWindow]
    return licenses.filter((item) => {
      const left = item.days_until_expiry
      return left > prevDays && left <= days
    })
  }, [licenses, activeWindow])

  const openDrilldown = async (windowKey) => {
    if (activeWindow === windowKey) {
      setActiveWindow(null)
      setDrilldown([])
      return
    }
    setActiveWindow(windowKey)
    setDrilldownLoading(true)
    try {
      const data = await api.listLicenses({ expiry_window: windowKey })
      setDrilldown(data.results || data)
    } catch {
      setDrilldown(filteredLicenses)
    } finally {
      setDrilldownLoading(false)
    }
  }

  const windowLabel = activeWindow
    ? WINDOWS.find((w) => w.key === activeWindow)?.label
    : ''

  return (
    <section className="page-stack">
      <div className="page-header">
        <div>
          <p className="eyebrow">Statistics</p>
          <h1>证照到期统计</h1>
        </div>
      </div>

      <div className="metrics-grid">
        <MetricCard label="有效证照" value={stats?.active_licenses} />
        <MetricCard label="即将到期" value={stats?.expiring_licenses} tone="warning" />
        <MetricCard label="已到期" value={stats?.expired_licenses} tone="danger" />
        <MetricCard label="借出中" value={stats?.borrowed_records} />
      </div>

      <div className="metrics-grid three-col">
        {WINDOWS.map((w) => (
          <button
            key={w.key}
            type="button"
            className={`metric metric-clickable metric-${activeWindow === w.key ? 'selected' : w.tone}`}
            onClick={() => openDrilldown(w.key)}
          >
            <span>{w.label}</span>
            <strong>{stats?.[w.field] ?? 0}</strong>
          </button>
        ))}
      </div>

      {activeWindow && (
        <div className="panel drilldown-panel">
          <div className="panel-title">
            <Clock size={18} />
            <h2>{windowLabel}证照清单</h2>
            <button
              type="button"
              className="ghost-button"
              onClick={() => { setActiveWindow(null); setDrilldown([]) }}
            >
              <ArrowLeft size={15} />
              <span>收起</span>
            </button>
          </div>
          {drilldownLoading ? (
            <div className="skeleton-list" />
          ) : drilldown.length ? (
            <div className="data-table">
              <div className="table-head license-row">
                <span>证照</span>
                <span>部门</span>
                <span>到期</span>
                <span>状态</span>
              </div>
              {drilldown.map((item) => (
                <div className="table-row license-row" key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <span>{item.license_no}</span>
                  </div>
                  <span>{item.owner_department}</span>
                  <span>{item.expiry_date}</span>
                  <StatusBadge status={item.computed_status} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="暂无证照" description={`当前没有${windowLabel}的证照。`} />
          )}
        </div>
      )}

      <div className="content-grid two-col">
        <div className="panel">
          <div className="panel-title">
            <PieChart size={18} />
            <h2>按类型统计</h2>
          </div>
          <div className="bar-list">
            {licenseTypes.map((type) => {
              const value = byType[type.value] || 0
              return (
                <div className="bar-row" key={type.value}>
                  <div>
                    <span>{type.label}</span>
                    <strong>{value}</strong>
                  </div>
                  <div className="bar-track">
                    <span style={{ width: `${(value / maxTypeCount) * 100}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="panel">
          <div className="panel-title">
            <BarChart3 size={18} />
            <h2>已到期清单</h2>
          </div>
          {stats?.expired?.length ? (
            <div className="record-list">
              {stats.expired.map((item) => (
                <div className="record-row" key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <span>{item.owner_department}</span>
                  </div>
                  <div className="row-right">
                    <StatusBadge status="expired" />
                    <span>{item.expiry_date}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="暂无已到期证照" description="当前没有超过到期日的证照。" />
          )}
        </div>
      </div>
    </section>
  )
}
