import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Boxes,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Globe2,
  Layers3,
  Plus,
  TriangleAlert,
} from 'lucide-react'
import { DAY, mondayOf, shiftDay } from '../shared/calendar.js'
import { api, format } from './api.js'
import WindowDialog from './WindowDialog.jsx'
import { Inspector, Schedule } from './Schedule.jsx'
import './style.css'

function SignalArt() {
  return (
    <div className="art" aria-hidden="true">
      <div className="dotgrid" />
      <div className="stack">
        {['base', 'middle', 'top'].map((layer) => (
          <div className={'plate ' + layer} key={layer}>
            <div className="plate-grid" />
            <div className="circuit" />
            <div className="pin" />
            <div className="slot" />
          </div>
        ))}
      </div>
    </div>
  )
}

function Dashboard() {
  const [week, setWeek] = useState(mondayOf)
  const [revision, setRevision] = useState(0)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState('')
  const refresh = () => setRevision((n) => n + 1)
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    api('/api/calendar?week=' + week, 'GET', undefined, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setData(next)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message)
      })
    return () => controller.abort()
  }, [week, revision])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])
  const ready = data?.week === week && !error
  const windows = ready ? data.windows : []
  const conflicts = ready ? data.conflicts : []
  const active = windows.filter((w) => !w.cancelled)
  const services = new Set(active.flatMap((w) => w.services))
  const weekStart = Date.parse(week)
  const hours =
    active.reduce(
      (sum, w) =>
        sum +
        Math.min(Date.parse(w.end), weekStart + 7 * DAY) -
        Math.max(Date.parse(w.start), weekStart),
      0,
    ) / 3600000
  const stats = [
    [CalendarRange, 'Planned windows', active.length, 'purple'],
    [Boxes, 'Affected services', services.size, 'teal'],
    [TriangleAlert, 'Conflict pairs', conflicts.length, 'orange'],
    [Clock3, 'Scheduled hours', +hours.toFixed(1), 'blue'],
  ]
  const range =
    format(week, { day: 'numeric', month: 'short' }) +
    ' – ' +
    format(shiftDay(week, 6), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  const open = (record) => setDialog({ record })
  return (
    <>
      <header>
        <div className="bar">
          <a className="brand" href="./">
            <img alt="" src="/windowline.svg" />
            Windowline
          </a>
          <span className="bar-split" />
          <span className="workspace">Operations workspace</span>
          <span className="timezone">
            <Globe2 />
            UTC
          </span>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span />
              OPERATIONS CALENDAR
            </div>
            <h1>Change calendar</h1>
            <p>
              Coordinate maintenance windows and catch shared-service conflicts.
            </p>
            <button className="hero-btn" onClick={() => open(null)}>
              <Plus size={17} />
              Schedule window
            </button>
          </div>
          <SignalArt />
        </section>
        <div className="week-controls">
          <div className="week-title">
            <span className="kicker">WEEKLY OVERVIEW</span>
            <h2>{range}</h2>
          </div>
          <div className="week-nav">
            <button
              className="icon"
              aria-label="Previous week"
              onClick={() => setWeek((w) => shiftDay(w, -7))}
            >
              <ChevronLeft />
            </button>
            <button onClick={() => setWeek(mondayOf())}>
              <CalendarDays size={15} />
              This week
            </button>
            <button
              className="icon"
              aria-label="Next week"
              onClick={() => setWeek((w) => shiftDay(w, 7))}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="stats">
          {stats.map(([Icon, label, value, color]) => (
            <div className="stat" key={label}>
              <i className={'symbol ' + color}>
                <Icon />
              </i>
              <div>
                <span>{label}</span>
                <strong>{ready ? value : '–'}</strong>
              </div>
            </div>
          ))}
        </div>
        {error ? (
          <div className="panel empty" role="alert">
            {error} <button onClick={refresh}>Retry</button>
          </div>
        ) : !ready ? (
          <p role="status">Loading calendar…</p>
        ) : (
          <div className="content">
            <Schedule windows={windows} conflicts={conflicts} open={open} />
            <Inspector windows={windows} conflicts={conflicts} open={open} />
          </div>
        )}
        <footer>
          <Layers3 size={15} />
          Windowline<span>All times in UTC</span>
        </footer>
      </main>
      {notice && (
        <div className="toast" role="status">
          <CircleCheck size={17} />
          {notice}
        </div>
      )}
      {dialog && (
        <WindowDialog
          record={dialog.record}
          date={
            week === mondayOf() ? new Date().toISOString().slice(0, 10) : week
          }
          refresh={refresh}
          onClose={() => setDialog(null)}
          onSaved={(w, msg) => {
            setDialog(null)
            setWeek(mondayOf(w.start))
            refresh()
            setNotice(msg)
          }}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<Dashboard />)
