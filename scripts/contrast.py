"""Contrast audit of the allígo palette (WCAG 2.1): text pairs need 4.5:1 (3:1 if large/bold ≥ 18.66px),
UI boundaries and meaningful icons 3:1. Reads the tokens from src/styles/index.css."""
import re, sys, json
css = open('src/styles/index.css').read()
T = {m[0]: m[1].lower() for m in re.findall(r'--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})', css)}
for k, v in re.findall(r'--color-([a-z0-9-]+):\s*var\(--color-([a-z0-9-]+)\)', css): T[k] = T[v]
def hx(c):
    c = c.lstrip('#'); return tuple(int(c[i:i+2], 16) / 255 for i in (0, 2, 4))
def lum(c):
    f = lambda v: v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (f(v) for v in hx(c)); return 0.2126 * r + 0.7152 * g + 0.0722 * b
def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True); return (la + 0.05) / (lb + 0.05)
def blend(fg, alpha, bg):
    f, b = hx(fg), hx(bg); return '#' + ''.join('%02x' % round((alpha * x + (1 - alpha) * y) * 255) for x, y in zip(f, b))
t = lambda k: T[k] if k in T else k
LIGHT = ['canvas', 'surface', 'soft', 'hover', 'pressed', 'selected', 'selected-hover', 'indigo-soft', 'accent-bg']
rows = []
def check(kind, fg, bg, need, where):
    r = ratio(t(fg), t(bg)); rows.append((kind, fg, bg, round(r, 2), need, r >= need, where))
# Body text tokens on every light surface
for fg in ['ink', 'ink-2', 'danger', 'alert-ink', 'attn-neutral', 'accent']:
    for bg in LIGHT: check('text', fg, bg, 4.5, 'text on light surfaces')
# The green is for graphics only (icons, completed steps): never text, so 3:1 on every light surface
for bg in LIGHT: check('ui', 'success', bg, 3.0, 'success green: icons and completed steps')
check('ui', 'ink-3', 'surface', 3.0, 'ink-3: disabled text / minor icons only'); check('ui', 'ink-3', 'canvas', 3.0, 'ink-3: disabled text / minor icons only')
check('text', '#ffffff', 'counter', 4.5, '«New» tag and unread counters')
check('text', 'ink', 'highlight', 4.5, 'search match')
check('text', 'indigo', 'indigo-tint', 4.5, 'landing device tags')
check('ui', 'success', 'success-bg', 3.0, 'success icon in its notice')
check('ui', 'success', 'surface', 3.0, 'completed step and its line (driver tracking)')
check('ui', '#ffffff', 'success', 4.5, 'white check on a completed step')
for a in [0.80, 0.75, 0.70]:
    check('text', blend('#ffffff', a, T['stage']), 'stage', 4.5, f'white/{int(a*100)} on the stage (landing, showcase)')
check('text', 'accent', 'selected-hover', 4.5, 'active filter under the pointer')
check('text', 'ink', 'selected-hover', 4.5, 'selected row under the pointer')
check('text', 'ink-2', 'selected-hover', 4.5, 'secondary text, selected row under the pointer')
check('text', 'ink-2', 'pressed', 4.5, 'secondary text while pressed')
check('text', 'danger', 'danger-bg-pressed', 4.5, 'danger button pressed')
# Tinted panels with their own text
for fg, bg in [('alert-ink', 'alert-bg'), ('alert-ink', 'alert-bg-hover'), ('ink', 'alert-bg'), ('ink-2', 'alert-bg'),
               ('danger', 'danger-bg'), ('danger', 'danger-bg-hover'), ('ink', 'danger-bg'), ('ink-2', 'danger-bg'),
               ('ink', 'success-bg'), ('ink-2', 'success-bg'), ('ink', 'info-bg'), ('ink-2', 'info-bg'),
               ('ink', '#e6e8f0'), ('ink-2', '#e6e8f0'), ('ink', '#fff3c4')]:
    check('text', fg, bg, 4.5, 'tinted panel')
# Status lozenges (bold 12-13px uppercase: small text → 4.5)
for k in ['received', 'review', 'assigned', 'onway', 'waiting', 'here', 'done', 'cancelled']:
    check('text', f'badge-{k}-fg', f'badge-{k}-bg', 4.5, 'status lozenge')
# White on dark fills
for bg in ['indigo', 'indigo-hover', 'danger', 'danger-hover', 'counter', 'success', 'badge-done-fg', '#1b1f3b']:
    check('text', '#ffffff', bg, 4.5, 'white text on fill')
for a in [0.85, 0.80, 0.75, 0.70]:
    check('text', blend('#ffffff', a, T['indigo']), 'indigo', 4.5, f'white/{int(a*100)} on navy')
check('text', blend('#ffffff', .75, blend('#ffffff', .10, T['stage'])), blend('#ffffff', .10, T['stage']), 4.5, 'white/75 on white/10 pill (landing «Advanced»)')
check('text', '#ffffff', blend('#ffffff', .08, T['stage']), 4.5, 'white on white/8 button (landing)')
# Graphics / non-text (3:1)
for fg, bg, w in [('#ffffff', 'coral', 'white «New» on coral'), ('#ffffff', 'taxi', 'white taxi icon'), ('read', 'surface', 'read ticks'),
                  ('alert', 'surface', 'warning icon'), ('coral', 'canvas', 'map pin / logo bars'),
                  ('control', 'surface', 'field / option / outline edge'), ('control', 'canvas', 'field edge on the page'),
                  ('control', 'soft', 'off switch track on a panel'), ('control', 'hover', 'edge under the pointer bg'),
                  ('control-hover', 'hover', 'edge under the pointer'), ('control', 'alert-bg', 'field on a warning panel'),
                  ('accent', 'surface', 'checkbox / radio / focus'), ('danger', 'surface', 'danger outline / error edge'),
                  ('ink-2', 'surface', 'secondary icons')]:
    check('ui', fg, bg, 3.0, w)
fails = [r for r in rows if not r[5]]
out = {'tokens': T, 'rows': rows}
json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/contrast.json', 'w'), indent=1)
for r in rows:
    if not r[5] or '-v' in sys.argv: print(('FAIL ' if not r[5] else 'ok   ') + f'{r[0]:4} {r[1]:>22} on {r[2]:<20} {r[3]:5}:1 (need {r[4]})  {r[6]}')
print(f'{len(rows)} pairs, {len(fails)} failing')

sys.exit(1 if fails else 0)
