import { copy, notify, setTheme } from './details.js'
import { navigate } from './navigation.js'

const terminal = document.querySelector('#terminal')
const input = document.querySelector('#terminal-input')
const output = document.querySelector('#terminal-out')
const dialog = document.querySelector('#download')
const resume = document.querySelector('a[data-cmd="resume"]').href
const github = document.querySelector('a[data-cmd="github"]').href
const [linkedin, instagram] = document.querySelectorAll('.profiles a')
const contacts = [
  { label: 'linkedin', url: linkedin.href },
  { label: 'instagram', url: instagram.href },
  { label: 'email', display: document.querySelector('.directory a').textContent },
  { label: 'phone', display: document.querySelector('.directory a[href^="tel:"]').textContent }
]
const phone = contacts.find(item => item.label === 'phone')
const digits = value => value.replace(/\D/g, '')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let selection, confirming = false, trail = false

function line(text, type = '') {
  const el = document.createElement(type === 'echo' ? 'div' : 'button')
  el.textContent = text
  el.className = 'term-line ' + type
  if (type !== 'echo') {
    el.type = 'button'
    el.title = 'Click to copy'
    el.addEventListener('click', () => copy(text))
  }
  output.append(el)
}

function showInput() {
  input.focus({ preventScroll: true })
  input.scrollIntoView({ block: 'nearest' })
}

function closeMenu() {
  if (!selection) return
  selection.list.querySelector('.hint').remove()
  selection.list.querySelector('.active').classList.remove('active')
  selection = null
}

function highlight(index) {
  selection.index = (index + contacts.length) % contacts.length
  selection.list.querySelectorAll('button').forEach((item, i) => {
    item.classList.toggle('active', i === selection.index)
  })
  input.setAttribute('aria-description', contacts[selection.index].label + ' selected. Use arrow keys, Enter or Escape.')
}

function contactAction({ label, url, display }) {
  if (url) window.open(url, '_blank', 'noopener,noreferrer')
  line(display || 'opened ' + label)
  showInput()
}

function contactMenu() {
  const list = document.createElement('div')
  list.className = 'contact-menu'
  list.innerHTML = '<p class="hint">↑↓ navigate · enter select · esc cancel</p>'
  for (const [index, contact] of contacts.entries()) {
    const button = document.createElement('button')
    button.textContent = contact.label
    button.type = 'button'
    button.addEventListener('mouseenter', () => {
      if (selection?.list === list) highlight(index)
    })
    button.addEventListener('click', () => contactAction(contact))
    list.insertBefore(button, list.lastChild)
  }
  selection = { list, index: 0 }
  output.append(list)
  highlight(0)
}

function picsTree(drop) {
  const tree = document.createElement('div')
  tree.className = 'tree'
  tree.textContent = 'pics/'
  const files = document.querySelectorAll('[data-file]')
  files.forEach((file, i) => {
    const row = document.createElement('div')
    row.textContent = i === files.length - 1 ? '└── ' : '├── '
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'link'
    button.textContent = file.dataset.file
    button.addEventListener('click', async () => {
      const success = await drop(file)
      if (success) line('dropped ' + file.dataset.file)
    })
    row.append(button)
    tree.append(row)
  })
  output.append(tree)
}

function downloadResume() {
  const link = document.createElement('a')
  link.href = resume
  link.download = 'steven-mai-resume.pdf'
  document.body.append(link)
  link.click()
  link.remove()
  notify('Résumé download started')
}

function help() {
  const commands = [
    'resume — open résumé and prompt to download',
    'contact — select a contact method',
    'pics — list photos to drop on the page',
    'github — open GitHub',
    'theme / toggle — switch time of day',
    'light / dark — choose a theme',
    'trail — toggle the original pointer trail and word hover effects',
    'help — show commands',
    'clear — clear terminal and photos',
    'shortcuts: linkedin, instagram, email, phone',
    'Click an output line to copy it. Flip the coin next to my name on the intro page.'
  ]
  commands.forEach(text => line(text))
}

function drawDot(event) {
  if (reduced.matches || event.pointerType !== 'mouse') return
  const dot = document.createElement('span')
  dot.className = 'trail'
  dot.style.left = event.clientX + 'px'
  dot.style.top = event.clientY + 'px'
  document.body.append(dot)
  setTimeout(() => dot.remove(), 510)
}

// Only split the text into words when someone opts in to the original effects.
function setTrail(enabled) {
  trail = enabled && !reduced.matches
  window.removeEventListener('pointermove', drawDot)
  if (!trail) {
    for (const word of document.querySelectorAll('.word')) word.replaceWith(word.textContent)
    return
  }
  window.addEventListener('pointermove', drawDot)
  for (const el of document.querySelectorAll('#name, .bio, #pronunciation, .bio a')) {
    el.normalize()
    for (const node of [...el.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE) continue
      const tokens = node.textContent.split(/(\s+)/).map(token => {
        if (!token.trim()) return token
        const word = document.createElement('span')
        word.className = 'word'
        word.textContent = token
        return word
      })
      node.replaceWith(...tokens)
    }
  }
}

export function initTerminal({ drop, clear }) {
  reduced.addEventListener('change', () => { if (trail) setTrail(false) })
  function run(raw) {
    const cmd = raw.trim().toLowerCase()
    closeMenu()
    input.removeAttribute('aria-description')
    input.value = ''
    line('> ' + raw, 'echo')
    if (confirming) {
      confirming = false
      if (cmd === 'yes' || cmd === 'y') {
        downloadResume()
        line('downloaded resume.pdf')
      } else line('cancelled')
    } else if (cmd === 'resume') {
      window.open(resume, '_blank', 'noopener,noreferrer')
      line('download resume? [y/n]')
      confirming = true
    } else if (cmd === 'contact') contactMenu()
    else if (cmd === 'pics') picsTree(drop)
    else if (cmd === 'github') {
      window.open(github, '_blank', 'noopener,noreferrer')
      line('opened github')
    } else if (cmd === 'clear') {
      output.replaceChildren()
      clear()
    } else if (cmd === 'help') help()
    else if (cmd === 'light' || cmd === 'dark') line(setTheme(cmd) + ' mode')
    else if (cmd === 'theme' || cmd === 'toggle') line(setTheme() + ' mode')
    else if (cmd === 'trail') {
      setTrail(!trail)
      line(reduced.matches ? 'trail disabled by reduced motion' : 'trail ' + (trail ? 'on' : 'off'))
    } else if (cmd) {
      const contact = ['phone number', 'phone#', 'number'].includes(cmd) || digits(cmd) === digits(phone.display)
        ? phone : contacts.find(c => c.label === cmd)
      if (contact) contactAction(contact)
      else line('command not found: ' + cmd, 'error')
    }
    showInput()
  }

  input.addEventListener('keydown', event => {
    if (event.isComposing) return
    const key = event.key
    if (selection && (key === 'ArrowDown' || key === 'ArrowUp')) {
      event.preventDefault()
      highlight(selection.index + (key === 'ArrowDown' ? 1 : -1))
    } else if (key === 'Escape' && (selection || confirming)) {
      event.preventDefault()
      confirming = false
      closeMenu()
      input.removeAttribute('aria-description')
      line('cancelled')
      showInput()
    } else if (key === 'Enter') {
      event.preventDefault()
      if (selection && !input.value) contactAction(contacts[selection.index])
      else run(input.value)
    }
  })
  terminal.querySelector('.console').addEventListener('click', event => {
    if (!event.target.closest('button') && !getSelection().toString()) input.focus()
  })
  function shortcut(cmd) {
    confirming = false
    run(cmd)
  }
  for (const button of terminal.querySelectorAll('[data-cmd]')) {
    button.addEventListener('click', () => shortcut(button.dataset.cmd))
  }
  document.querySelector('#help-toggle').addEventListener('click', () => shortcut('help'))

  // Let standard anchors open the actual PDF or profile, including with modifier keys.
  for (const link of document.querySelectorAll('a[data-cmd="resume"]')) {
    link.addEventListener('click', () => {
      dialog.returnValue = ''
      dialog.showModal()
    })
  }
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'yes') downloadResume()
  })
  dialog.addEventListener('keydown', event => {
    if (event.key === 'y' || event.key === 'n') dialog.close(event.key === 'y' ? 'yes' : 'no')
  })

  // Keep the original type-to-command interaction without trapping tab focus.
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
        event.isComposing || dialog.open || event.target.closest('a, button, input, textarea, [contenteditable]')) return
    if (!/^[a-z0-9?/]$/i.test(event.key)) return
    event.preventDefault()
    if (terminal.hidden) navigate('/terminal')
    showInput()
    if (event.key === '?') shortcut('help')
    else if (event.key !== '/') input.value += event.key
  })
}
