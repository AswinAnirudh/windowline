import React, { useState } from 'react'
import {
  ChevronRight,
  ListFilter,
  Search,
  TriangleAlert,
  Check,
  RadioTower,
  CalendarDays,
} from 'lucide-react'
import { dayText, time, format } from './api.js'
import { SERVICES } from '../shared/calendar.js'

export function Schedule({ windows, conflicts, open }) {
  const [query, setQuery] = useState('')
  const [service, setService] = useState('')
  const activeIds = new Set(conflicts.flatMap((c) => [c.first, c.second]))
  const rows = windows.filter(
    (w) =>
      (!service || w.services.includes(service)) &&
      [w.title, w.owner, ...w.services]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  )
  return (
    <section className="panel schedule">
      <div className="panel-title">
        <div>
          <CalendarDays />
          <h2>Window schedule</h2>
        </div>
        <span className="count">{rows.length}</span>
      </div>
      <div className="filters">
        <label className="search">
          <Search />
          <input
            aria-label="Search windows"
            placeholder="Search windows…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="select">
          <ListFilter />
          <select
            aria-label="Filter by service"
            value={service}
            onChange={(e) => setService(e.target.value)}
          >
            <option value="">All services</option>
            {SERVICES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="rows">
        {rows.map((w) => (
          <button className="window-row" key={w._id} onClick={() => open(w)}>
            <span className="date-tile">
              <small>{format(w.start, { weekday: 'short' })}</small>
              <strong>{format(w.start, { day: '2-digit' })}</strong>
            </span>
            <span className="window-info">
              <strong>{w.title}</strong>
              <small>
                {time(w.start)}–
                {w.start.slice(0, 10) !== w.end.slice(0, 10) &&
                  dayText(w.end) + ' '}
                {time(w.end)} UTC <b>·</b> {w.owner}
              </small>
              <span className="tags">
                {w.services.map((s) => (
                  <em key={s}>{s}</em>
                ))}
              </span>
            </span>
            <span
              className={
                'status ' +
                (w.cancelled
                  ? 'muted'
                  : activeIds.has(w._id)
                    ? 'amber'
                    : 'green')
              }
            >
              <i />
              {w.cancelled
                ? 'Cancelled'
                : activeIds.has(w._id)
                  ? 'Conflict'
                  : 'Clear'}
            </span>
            <ChevronRight className="chev" />
          </button>
        ))}
      </div>
      {!rows.length && (
        <p className="empty">
          {windows.length
            ? 'No windows match these filters.'
            : 'No windows scheduled this week.'}
        </p>
      )}
    </section>
  )
}

export function Inspector({ windows, conflicts, open }) {
  const active = windows.filter((w) => !w.cancelled)
  return (
    <aside>
      <section className="panel">
        <div className="panel-title">
          <div>
            <TriangleAlert />
            <h2>Conflict watch</h2>
          </div>
          <span className={'count ' + (conflicts.length ? 'amber' : '')}>
            {conflicts.length}
          </span>
        </div>
        {conflicts.length ? (
          conflicts.map((c) => (
            <div className="collision" key={c.first + c.second}>
              <div className="collision-label">
                <i />
                Shared service overlap
              </div>
              <h3>{c.services.join(' + ')}</h3>
              <p>
                {dayText(c.start)} · {time(c.start)}–
                {c.start.slice(0, 10) !== c.end.slice(0, 10) &&
                  dayText(c.end) + ' '}
                {time(c.end)} UTC
              </p>
              <div className="pair">
                {[c.first, c.second].map((id) => (
                  <button
                    key={id}
                    onClick={() => open(windows.find((w) => w._id === id))}
                  >
                    <span />
                    {windows.find((w) => w._id === id).title}
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
            </div>
          ))
        ) : (
          <p className="all-clear">
            <Check size={18} /> No overlapping services this week.
          </p>
        )}
      </section>
      <section className="panel">
        <div className="panel-title">
          <div>
            <RadioTower />
            <h2>Service activity</h2>
          </div>
        </div>
        <div className="activity">
          {SERVICES.map((s) => {
            const count = active.filter((w) => w.services.includes(s)).length
            return (
              <div key={s}>
                <span>{s}</span>
                <span className="meter">
                  <i
                    style={{
                      width: (count / Math.max(1, active.length)) * 100 + '%',
                    }}
                  />
                </span>
                <b>{count}</b>
              </div>
            )
          })}
        </div>
      </section>
    </aside>
  )
}
