const states = ['Pending', 'In Progress', 'Resolved'];
const categories = ['IT', 'Electrical', 'Facilities', 'Network'];
const seed = [
    {id:101, owner:2, category:'Electrical', location:'Block A, Room 12', description:'The classroom light flickers.', status:'Pending', history:[]},
    {id:102, owner:1, category:'IT', location:'Block B, Lab 1', description:'The lab computer keyboard stopped responding.', status:'Resolved', history:[{status:'In Progress', note:'Checked the keyboard.'},{status:'Resolved', note:'Replaced the keyboard.'}]},
    {id:103, owner:2, category:'Facilities', location:'Library entrance', description:'The door handle is loose.', status:'In Progress', history:[{status:'In Progress', note:'Inspected the handle.'}]},
    {id:104, owner:1, category:'IT', location:'Block B, Lab 2, PC-12', description:'The monitor turns on and off during practical sessions.', status:'Pending', history:[]},
];
const key = 'campusfix-complaints-v1';
const $ = id => document.getElementById(id);
let role = 'student';
let tickets = structuredClone(seed);
try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) tickets = saved;
} catch {}
const categoryFilter = $('category-filter');
const statusFilter = $('status-filter');
const modal = $('dialog');
modal.setAttribute('aria-labelledby', 'dialog-title');
const body = $('dialog-body');

function el(tag, label, className) {
    const item = document.createElement(tag);
    if (label != null) item.textContent = label;
    if (className) item.className = className;
    return item;
}

function save(message) {
    try {
        localStorage.setItem(key, JSON.stringify(tickets));
    } catch {
        message += ' Changes will last until you close this page.';
    }
    $('announcement').textContent = message;
    render();
}

function badge(status) {
    return el('span', status, 'badge ' + status.toLowerCase().replaceAll(' ', '-'));
}

function totals(items) {
    const open = items.filter(ticket => ticket.status !== 'Resolved').length;
    return [open, items.length - open, items.length];
}

function table() {
    const grid = el('table');
    const header = el('thead');
    const headings = el('tr');
    for (const label of ['Category', 'Open', 'Resolved', 'Total']) {
        const cell = el('th', label);
        cell.scope = 'col';
        headings.append(cell);
    }
    header.append(headings);
    grid.append(header);
    const rows = el('tbody');
    for (const category of [...categories, 'All categories']) {
        const row = el('tr');
        const label = el('th', category);
        label.scope = 'row';
        row.append(label);
        const items = category === 'All categories' ? tickets : tickets.filter(ticket => ticket.category === category);
        for (const count of totals(items)) row.append(el('td', count));
        rows.append(row);
    }
    grid.append(rows);
    return grid;
}

function render() {
    const staff = role === 'staff';
    $('heading').textContent = staff ? 'Maintenance queue' : 'My complaints';
    $('intro').textContent = staff ? 'Filter campus issues, record work, and review category totals.' : 'Report a campus issue and follow it through to resolution.';
    $('list-title').textContent = staff ? 'All complaints' : 'Complaint history';
    $('new-ticket').hidden = staff;
    $('filters').hidden = !staff;
    $('summary').hidden = !staff;
    const visible = staff ? tickets : tickets.filter(ticket => ticket.owner === 1);
    const filtered = staff ? visible.filter(ticket =>
        (!categoryFilter.value || ticket.category === categoryFilter.value) &&
        (!statusFilter.value || ticket.status === statusFilter.value)
    ) : visible;
    $('count').textContent = filtered.length === 1 ? '1 complaint' : filtered.length + ' complaints';
    const counters = ['Open', 'Resolved', 'Total'].map((label, index) => {
        const card = el('article', null, 'stat');
        card.style.setProperty('--tone', ['#d5a247', '#459d79', '#5c7f97'][index]);
        card.append(el('p', label), el('strong', totals(visible)[index]));
        return card;
    });
    $('stats').replaceChildren(...counters);
    const rows = [...filtered].sort((a,b) => b.id - a.id).map(ticket => {
        const row = el('button', null, 'ticket');
        row.type = 'button';
        const title = el('span');
        title.append(el('strong', ticket.location), el('small', ticket.category));
        row.append(el('span', 'CF-' + ticket.id, 'ticket-id'), title, badge(ticket.status));
        row.addEventListener('click', () => detail(ticket));
        return row;
    });
    $('tickets').replaceChildren(...(rows.length ? rows : [el('p','No complaints match these filters.', 'empty')]));
    if (staff) $('category-summary').replaceChildren(table());
}

function show(title, ...contents) {
    $('dialog-title').textContent = title;
    body.replaceChildren(...contents);
    if (!modal.open) modal.showModal();
}

function field(text, ctrl) {
    const label = el('label', text);
    label.append(ctrl);
    return label;
}

function noteError(input, message) {
    input.setCustomValidity(message);
    input.reportValidity();
}

function newComplaint() {
    const form = el('form');
    const category = el('select');
    const placeholder = new Option('Select a category','',true,true);
    placeholder.disabled = true;
    category.add(placeholder);
    for (const name of categories) category.add(new Option(name,name));
    category.required = true;
    const location = el('input');
    location.required = true;
    location.maxLength = 150;
    const description = el('textarea');
    description.required = true;
    description.maxLength = 1000;
    for (const input of [location, description]) input.addEventListener('input', () => input.setCustomValidity(''));
    form.append(field('Category',category),field('Location',location),field('Description',description),el('button','Submit complaint','primary'));
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (role !== 'student') return;
        if (!location.value.trim()) return noteError(location, 'Enter a location.');
        if (!description.value.trim()) return noteError(description, 'Describe the issue.');
        const ticket = {
            id:Math.max(...tickets.map(item => item.id), 100)+1, owner:1,
            category:category.value, location:location.value.trim(),
            description:description.value.trim(), status:'Pending', history:[],
            createdAt:new Date().toISOString()
        };
        tickets.push(ticket);
        save('Complaint CF-' + ticket.id + ' submitted.');
        detail(ticket);
    });
    show('Report a campus issue', form);
    category.focus();
}

function time(date) {
    return date ? new Date(date).toLocaleString() : '';
}

function detail(ticket) {
    const metadata = el('p', ticket.category + ' · ' + ticket.location, 'detail-meta');
    const description = el('p', ticket.description, 'description');
    const history = el('ol', null, 'timeline');
    for (const event of [{status:'Pending', note:'Complaint submitted.', date:ticket.createdAt}, ...ticket.history]) {
        const item = el('li', null, 'event');
        item.append(badge(event.status), el('p', event.note));
        if (event.date) item.append(el('small',time(event.date)));
        history.append(item);
    }
    const content = [metadata, description, el('h2','Status history'), history];
    if (role === 'staff' && ticket.status !== 'Resolved') {
        const from = ticket.status;
        const next = states[states.indexOf(from)+1];
        const form = el('form');
        const note = el('textarea');
        note.maxLength = 500;
        note.required = next === 'Resolved';
        note.addEventListener('input', () => note.setCustomValidity(''));
        form.append(field(note.required ? 'Resolution note' : 'Progress note (optional)',note),
            el('button', note.required ? 'Mark resolved' : 'Start work','primary'));
        form.addEventListener('submit', event => {
            event.preventDefault();
            if (role !== 'staff' || ticket.status !== from) return;
            if (note.required && !note.value.trim()) return noteError(note, 'Enter a resolution note.');
            ticket.status = next;
            ticket.history.push({status:next, note:note.value.trim() || 'Work started.', date:new Date().toISOString()});
            save('Complaint CF-' + ticket.id + ' is now ' + next + '.');
            detail(ticket);
            $('close').focus();
        });
        content.push(form);
    }
    show('Complaint CF-' + ticket.id, ...content);
}

for (const category of categories) categoryFilter.add(new Option(category,category));
for (const status of states) statusFilter.add(new Option(status,status));
for (const filter of [categoryFilter,statusFilter]) filter.addEventListener('change', render);
for (const button of document.querySelectorAll('[data-role]')) {
    button.addEventListener('click', () => {
        role = button.dataset.role;
        for (const toggle of document.querySelectorAll('[data-role]')) {
            toggle.setAttribute('aria-pressed', String(toggle === button));
        }
        render();
    });
}
$('new-ticket').addEventListener('click',newComplaint);
$('close').addEventListener('click', () => modal.close());
render();
