import React, { useEffect, useRef, useState } from 'react'
import { CalendarClock, X } from 'lucide-react'
import { SERVICES } from '../shared/calendar.js'
import { api } from './api.js'

export default function WindowDialog({
  record,
  date,
  onClose,
  onSaved,
  refresh,
}) {
  const dialog = useRef(null)
  const [form, setForm] = useState(() => ({
    title: record?.title || '',
    owner: record?.owner || '',
    notes: record?.notes || '',
    services: record?.services || [],
    start: record?.start.slice(0, 16) || date + 'T09:00',
    end: record?.end.slice(0, 16) || date + 'T10:00',
  }))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const locked = !!record?.cancelled
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  async function save(cancel = false) {
    setError('')
    if (!cancel && !form.services.length)
      return setError('Select at least one affected service.')
    setBusy(true)
    try {
      const path = '/api/windows' + (record ? '/' + record._id : '')
      const updated = cancel
        ? await api(path + '/cancel', 'POST', { version: record.version })
        : await api(path, record ? 'PUT' : 'POST', {
            ...form,
            start: new Date(form.start + 'Z').toISOString(),
            end: new Date(form.end + 'Z').toISOString(),
            version: record?.version,
          })
      onSaved(
        updated,
        cancel
          ? 'Window cancelled.'
          : record
            ? 'Window updated.'
            : 'Window scheduled.',
      )
    } catch (err) {
      setError(err.message)
      if (err.status === 409) refresh()
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      aria-labelledby="dialog-title"
    >
      <div className="dialog-head">
        <i className="symbol purple">
          <CalendarClock />
        </i>
        <button
          className="icon"
          aria-label="Close dialog"
          disabled={busy}
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      <h2 id="dialog-title">
        {locked
          ? 'Cancelled window'
          : record
            ? 'Edit window'
            : 'Schedule a window'}
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <fieldset disabled={busy || locked || confirm} className="fields">
          <label>
            Change title
            <input
              name="title"
              value={form.title}
              onChange={change}
              placeholder="e.g. Gateway traffic shift"
              required
              minLength="3"
              maxLength="90"
            />
          </label>
          <label>
            Change owner
            <input
              name="owner"
              value={form.owner}
              onChange={change}
              placeholder="Full name"
              required
              minLength="2"
              maxLength="45"
            />
          </label>
          <div className="date-fields">
            {['start', 'end'].map((key) => (
              <label key={key}>
                {key === 'start' ? 'Starts' : 'Ends'} (UTC)
                <input
                  type="datetime-local"
                  name={key}
                  value={form[key]}
                  onChange={change}
                  required
                />
              </label>
            ))}
          </div>
          <fieldset className="service-fields">
            <legend>Affected services</legend>
            {SERVICES.map((s) => (
              <label key={s}>
                <input
                  type="checkbox"
                  checked={form.services.includes(s)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      services: e.target.checked
                        ? [...form.services, s]
                        : form.services.filter((x) => x !== s),
                    })
                  }
                />
                {s}
              </label>
            ))}
          </fieldset>
          <label>
            Change notes <small>(optional)</small>
            <textarea
              name="notes"
              rows="2"
              maxLength="800"
              value={form.notes}
              onChange={change}
            />
          </label>
        </fieldset>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {confirm ? (
          <>
            <p>
              Cancel this maintenance window? It will stay in the calendar and
              release its services.
            </p>
            <div className="actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirm(false)}
              >
                Keep window
              </button>
              <button
                className="danger"
                type="button"
                disabled={busy}
                onClick={() => save(true)}
              >
                Confirm cancellation
              </button>
            </div>
          </>
        ) : (
          <div className="actions">
            {record && !locked && (
              <button
                type="button"
                className="text-danger"
                disabled={busy}
                onClick={() => setConfirm(true)}
              >
                Cancel window
              </button>
            )}
            <button type="button" disabled={busy} onClick={onClose}>
              Close
            </button>
            {!locked && (
              <button className="primary" disabled={busy}>
                {busy ? 'Saving…' : record ? 'Save changes' : 'Schedule window'}
              </button>
            )}
          </div>
        )}
      </form>
    </dialog>
  )
}
