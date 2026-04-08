/* ============================================================
   NetTrack — Data.js
   Storage: localStorage (auto-save on every change)
   ============================================================ */

const STORAGE_KEY = 'nettrack_contacts_v1';

let contacts = [];
let sortField = 'date';
let sortDir   = 'desc'; // 'asc' | 'desc'
let editingId = null;

/* ── Persistence ─────────────────────────────────────────── */

function loadContacts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    contacts = raw ? JSON.parse(raw) : [];
  } catch {
    contacts = [];
  }
}

function saveContacts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  } catch {
    showToast('⚠ Storage full — data may not be saved.', true);
  }
}

/* Auto-save when user closes / refreshes the tab */
window.addEventListener('beforeunload', saveContacts);

/* ── Helpers ─────────────────────────────────────────────── */

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function initials(name) {
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '');
}

function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[+m - 1]} ${+d}, ${y}`;
}

function escape(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

/* ── Sorting ─────────────────────────────────────────────── */

function sortBy(field) {
  if (sortField === field) {
    sortDir = sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    sortField = field;
    sortDir = 'asc';
  }
  updateSortArrows();
  renderTable();
}

function updateSortArrows() {
  ['name','date','role','company'].forEach(f => {
    const el = document.getElementById('sort-' + f);
    if (!el) return;
    el.textContent = f === sortField ? (sortDir === 'asc' ? '↑' : '↓') : '↕';
    el.style.color = f === sortField ? 'var(--gold)' : '';
  });
}

function getSorted(list) {
  return [...list].sort((a, b) => {
    let av = (a[sortField] ?? '').toLowerCase();
    let bv = (b[sortField] ?? '').toLowerCase();
    if (av < bv) return sortDir === 'asc' ? -1 : 1;
    if (av > bv) return sortDir === 'asc' ?  1 : -1;
    return 0;
  });
}

/* ── Render ──────────────────────────────────────────────── */

function renderTable() {
  const tbody     = document.getElementById('table-body');
  const emptyEl   = document.getElementById('empty-state');
  const countEl   = document.getElementById('contact-count');
  const query     = (document.getElementById('search-input')?.value ?? '').toLowerCase();

  const filtered = contacts.filter(c => {
    if (!query) return true;
    return [c.name, c.role, c.company, c.notes].some(v =>
      (v ?? '').toLowerCase().includes(query)
    );
  });

  const sorted = getSorted(filtered);

  countEl.textContent = contacts.length + ' contact' + (contacts.length !== 1 ? 's' : '');

  if (sorted.length === 0) {
    tbody.innerHTML = '';
    emptyEl.classList.remove('hidden');
    emptyEl.style.display = '';
    return;
  }

  emptyEl.style.display = 'none';

  tbody.innerHTML = sorted.map(c => `
    <tr data-id="${c.id}">
      <td>
        <div class="name-cell">
          <span class="cell-avatar">${escape(initials(c.name).toUpperCase())}</span>
          <span class="cell-name">${escape(c.name)}</span>
        </div>
      </td>
      <td class="cell-date">${formatDate(c.date)}</td>
      <td class="cell-role">${escape(c.role) || '<span style="color:var(--text-muted)">—</span>'}</td>
      <td class="cell-company">${escape(c.company) || '<span style="color:var(--text-muted)">—</span>'}</td>
      <td>
        ${c.linkedin
          ? `<a class="linkedin-link" href="${escape(c.linkedin)}" target="_blank" rel="noopener">
               ${escape(linkedinHandle(c.linkedin))}
             </a>`
          : '<span style="color:var(--text-muted)">—</span>'
        }
      </td>
      <td class="cell-notes" title="${escape(c.notes)}">${escape(c.notes) || '<span style="color:var(--text-muted)">—</span>'}</td>
      <td>
        <div class="action-cell">
          <button class="btn-edit"  title="Edit"   onclick="editContact('${c.id}')">✎</button>
          <button class="btn-delete" title="Delete" onclick="deleteContact('${c.id}')">✕</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function linkedinHandle(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.replace(/\/$/, '').split('/');
    return parts[parts.length - 1] || url;
  } catch {
    return url;
  }
}

/* ── Modal ───────────────────────────────────────────────── */

function openModal(id) {
  editingId = id ?? null;
  const overlay   = document.getElementById('modal-overlay');
  const titleEl   = document.getElementById('modal-title');
  const errorEl   = document.getElementById('form-error');

  errorEl.classList.add('hidden');

  if (id) {
    const c = contacts.find(x => x.id === id);
    if (!c) return;
    titleEl.textContent = 'Edit Contact';
    document.getElementById('f-name').value     = c.name     ?? '';
    document.getElementById('f-date').value     = c.date     ?? '';
    document.getElementById('f-role').value     = c.role     ?? '';
    document.getElementById('f-company').value  = c.company  ?? '';
    document.getElementById('f-linkedin').value = c.linkedin ?? '';
    document.getElementById('f-notes').value    = c.notes    ?? '';
  } else {
    titleEl.textContent = 'Add Contact';
    // Default date to today
    document.getElementById('f-name').value     = '';
    document.getElementById('f-date').value     = new Date().toISOString().slice(0, 10);
    document.getElementById('f-role').value     = '';
    document.getElementById('f-company').value  = '';
    document.getElementById('f-linkedin').value = '';
    document.getElementById('f-notes').value    = '';
  }

  overlay.classList.remove('hidden');
  setTimeout(() => document.getElementById('f-name').focus(), 50);
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  editingId = null;
}

function closeModalOutside(e) {
  if (e.target.id === 'modal-overlay') closeModal();
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'Enter' && !document.getElementById('modal-overlay').classList.contains('hidden')) {
    if (document.activeElement.tagName !== 'TEXTAREA') saveContact();
  }
});

/* ── CRUD ────────────────────────────────────────────────── */

function saveContact() {
  const name     = document.getElementById('f-name').value.trim();
  const date     = document.getElementById('f-date').value;
  const role     = document.getElementById('f-role').value.trim();
  const company  = document.getElementById('f-company').value.trim();
  const linkedin = document.getElementById('f-linkedin').value.trim();
  const notes    = document.getElementById('f-notes').value.trim();
  const errorEl  = document.getElementById('form-error');

  if (!name) {
    errorEl.textContent = 'Please enter at least a name.';
    errorEl.classList.remove('hidden');
    document.getElementById('f-name').focus();
    return;
  }

  errorEl.classList.add('hidden');

  if (editingId) {
    const idx = contacts.findIndex(x => x.id === editingId);
    if (idx !== -1) {
      contacts[idx] = { ...contacts[idx], name, date, role, company, linkedin, notes };
      showToast('✓ Contact updated');
    }
  } else {
    contacts.push({ id: uid(), name, date, role, company, linkedin, notes });
    showToast('✓ Contact added');
  }

  saveContacts();
  closeModal();
  renderTable();
}

function editContact(id) {
  openModal(id);
}

function deleteContact(id) {
  const c = contacts.find(x => x.id === id);
  if (!c) return;

  // Inline confirm row highlight
  const row = document.querySelector(`tr[data-id="${id}"]`);
  if (row) {
    row.style.background = 'rgba(224,82,82,.12)';
    row.style.transition = 'background .2s';
  }

  const confirmed = confirm(`Delete "${c.name}" from your contacts?`);
  if (!confirmed) {
    if (row) row.style.background = '';
    return;
  }

  contacts = contacts.filter(x => x.id !== id);
  saveContacts();
  renderTable();
  showToast('Contact removed', false, true);
}

/* ── Toast ───────────────────────────────────────────────── */

let toastTimer = null;

function showToast(msg, isError = false, isWarn = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast' + (isError || isWarn ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.add('hidden'); }, 2800);
}

/* ── Init ────────────────────────────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {
  loadContacts();
  updateSortArrows();
  renderTable();
});