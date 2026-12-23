"""Geometric reconstruction of the allígo logotype and «ll» symbol.

All coordinates are in the pixel space of the raster logo embedded in the
style guide (1774 x 887), y pointing down. Every shape is a primitive
(parallelogram, rectangle, circle, rotated ellipse) fitted to that raster,
then combined with boolean operations so the output has clean outlines.
"""
import json
import math
import os
import pathops

K = 0.2837          # slant of «allí»: horizontal shift per unit of height (~15.8°)
BASE = 597.33       # baseline
XH = 310.0          # x-height (top of a/í/g stems)
ASC = 202.33        # ascender (top of the ll and í dot)

KAPPA = 0.5522847498


def poly(pts):
    p = pathops.Path()
    p.moveTo(*pts[0])
    for q in pts[1:]:
        p.lineTo(*q)
    p.close()
    return p


def slanted(left_at_base, width, top, bottom=BASE):
    """Parallelogram leaning right, defined by its left edge at the baseline."""
    def lx(y):
        return left_at_base + K * (BASE - y)
    return poly([(lx(bottom), bottom), (lx(bottom) + width, bottom),
                 (lx(top) + width, top), (lx(top), top)])


def rect(x0, y0, x1, y1):
    return poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])


def ellipse(cx, cy, rx, ry, angle_deg=0.0):
    t = math.radians(angle_deg)
    ux, uy = math.cos(t), math.sin(t)       # first axis
    vx, vy = -math.sin(t), math.cos(t)      # second axis

    def P(a, b):
        return (cx + a * rx * ux + b * ry * vx, cy + a * rx * uy + b * ry * vy)

    p = pathops.Path()
    p.moveTo(*P(1, 0))
    quads = [((1, KAPPA), (KAPPA, 1), (0, 1)),
             ((-KAPPA, 1), (-1, KAPPA), (-1, 0)),
             ((-1, -KAPPA), (-KAPPA, -1), (0, -1)),
             ((KAPPA, -1), (1, -KAPPA), (1, 0))]
    for c1, c2, e in quads:
        p.cubicTo(*P(*c1), *P(*c2), *P(*e))
    p.close()
    return p


def circle(cx, cy, r):
    return ellipse(cx, cy, r, r)


def U(a, b):
    return pathops.op(a, b, pathops.PathOp.UNION)


def D(a, b):
    return pathops.op(a, b, pathops.PathOp.DIFFERENCE)


def I(a, b):
    return pathops.op(a, b, pathops.PathOp.INTERSECTION)


P = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "logo-params.json")))

# --- coral «ll» -----------------------------------------------------------
L_W = P["ll_width"]
l1 = slanted(P["l1_left"], L_W, ASC)
# Space between letters, in strokes of an «l»: one gap between two slanted strokes, and a smaller one
# next to the round letters, because a curve already leaves air above and below.
GAP_S = P["gap_straight"] * L_W
GAP_R = P["gap_round"] * L_W
L2_LEFT = P["l1_left"] + L_W + GAP_S
I_LEFT = L2_LEFT + L_W + GAP_S
l2 = slanted(L2_LEFT, L_W, ASC)

# --- í: stem + dot cut from the same slanted bar ----------------------------
I_W = P["i_width"]
i_stem = slanted(I_LEFT, I_W, P["i_top"])
i_dot = slanted(I_LEFT, I_W, ASC, P["i_dot_bottom"])

# --- a: rotated elliptic bowl + slanted stem ------------------------------
a_bowl = ellipse(*P["a_bowl"])
a_stem = poly([tuple(q) for q in P["a_stem_quad"]])
a_counter = ellipse(*P["a_counter"])
glyph_a = D(U(a_bowl, a_stem), a_counter)

# --- g: upright bowl + stem + descender -----------------------------------
gs_l, gs_r = P["g_stem_left"], P["g_stem_right"]
g_bowl = ellipse(*P["g_bowl"])
g_counter = circle(*P["g_counter"])
ocx, ocy, oR = P["g_desc_outer"]
icx, icy, ir = P["g_desc_inner"]
g_stem = rect(gs_l, XH, gs_r, ocy)
outer = circle(ocx, ocy, oR)
lower_right = rect(icx, ocy, ocx + oR + 1, ocy + oR + 1)
lower_left = rect(ocx - oR - 1, BASE, icx, ocy + oR + 1)
desc = I(outer, U(lower_right, lower_left))
hole = U(circle(icx, icy, ir), rect(icx, XH, icx + ir, icy))
desc = D(desc, hole)
glyph_g = D(U(U(g_bowl, g_stem), desc), g_counter)

# --- o ----------------------------------------------------------------------
glyph_o = D(ellipse(*P["o_outer"]), ellipse(*P["o_counter"]))

indigo = U(U(U(glyph_a, i_stem), U(i_dot, glyph_g)), glyph_o)
coral = U(l1, l2)


def d_of(path):
    out = []
    for verb, pts in path.segments:
        if verb == "moveTo":
            out.append("M%.2f %.2f" % pts[0])
        elif verb == "lineTo":
            out.append("L%.2f %.2f" % pts[0])
        elif verb == "curveTo":
            out.append("C" + " ".join("%.2f %.2f" % q for q in pts))
        elif verb == "qCurveTo":
            out.append("Q" + " ".join("%.2f %.2f" % q for q in pts))
        elif verb == "closePath":
            out.append("Z")
        elif verb == "endPath":
            pass
        else:
            raise ValueError(verb)
    return "".join(out)


def shift(path, dx, dy, s=1.0):
    q = pathops.Path()
    pen = q.getPen()
    path.draw(_Shift(pen, dx, dy, s))
    return q


class _Shift:
    def __init__(self, pen, dx, dy, s):
        self.pen, self.dx, self.dy, self.s = pen, dx, dy, s

    def _t(self, pts):
        return [((x + self.dx) * self.s, (y + self.dy) * self.s) for x, y in pts]

    def moveTo(self, p):
        self.pen.moveTo(*self._t([p]))

    def lineTo(self, p):
        self.pen.lineTo(*self._t([p]))

    def curveTo(self, *pts):
        self.pen.curveTo(*self._t(pts))

    def qCurveTo(self, *pts):
        self.pen.qCurveTo(*self._t(pts))

    def closePath(self):
        self.pen.closePath()

    def endPath(self):
        self.pen.endPath()


def to_slant(path, x_at_base):
    """Smallest horizontal distance from a slanted edge to the outline, between the x-height and the baseline."""
    best, cur = math.inf, None
    for verb, pts in path.segments:
        if verb == "curveTo":
            q = [cur, *pts]
            for n in range(2001):
                t = n / 2000
                w = ((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3)
                x, y = (sum(k * v[i] for k, v in zip(w, q)) for i in (0, 1))
                if XH < y < BASE:
                    best = min(best, x - x_at_base - K * (BASE - y))
        if pts:
            cur = pts[-1]
    return best


# Place «a», «g» and «o» at those exact gaps.
glyph_a = shift(glyph_a, P["l1_left"] - GAP_S - max(x for x, y in P["a_stem_quad"] if y == BASE), 0)
g_dx = GAP_R - to_slant(glyph_g, I_LEFT + I_W)
glyph_g = shift(glyph_g, g_dx, 0)
glyph_o = shift(glyph_o, gs_r + g_dx + GAP_R - glyph_o.bounds[0], 0)
indigo = U(U(U(glyph_a, i_stem), U(i_dot, glyph_g)), glyph_o)

# Bounds of the whole mark
bx0 = min(indigo.bounds[0], coral.bounds[0])
by0 = min(indigo.bounds[1], coral.bounds[1])
bx1 = max(indigo.bounds[2], coral.bounds[2])
by1 = max(indigo.bounds[3], coral.bounds[3])

# Normalise so the stroke of an «l» (x in the guide) is the unit of the safe area
SC = 1.0
ind_n = shift(indigo, -bx0, -by0, SC)
cor_n = shift(coral, -bx0, -by0, SC)
W, H = (bx1 - bx0) * SC, (by1 - by0) * SC

svgs = {}

svgs["alligo-logo.svg"] = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.2f} {H:.2f}" role="img" aria-label="allígo">
  <path fill="#222749" d="{d_of(ind_n)}"/>
  <path fill="#ff4848" d="{d_of(cor_n)}"/>
</svg>
'''

svgs["alligo-logo-white.svg"] = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.2f} {H:.2f}" role="img" aria-label="allígo">
  <path fill="#FFFFFF" d="{d_of(ind_n)}"/>
  <path fill="#ff4848" d="{d_of(cor_n)}"/>
</svg>
'''

svgs["alligo-logo-indigo-1ink.svg"] = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.2f} {H:.2f}" role="img" aria-label="allígo">
  <path fill="#222749" d="{d_of(U(ind_n, cor_n))}"/>
</svg>
'''

# --- Symbol: the two «ll» centred in an upright square ------------------------
cx0, cy0, cx1, cy1 = coral.bounds
lw, lh = cx1 - cx0, cy1 - cy0
side = lh * 1.55            # matches the proportion of the guide's square tile
ox = (side - lw) / 2 - cx0
oy = (side - lh) / 2 - cy0
ll = shift(coral, ox, oy)
ll_d = d_of(ll)

svgs["alligo-symbol.svg"] = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {side:.2f} {side:.2f}" role="img" aria-label="allígo">
  <rect width="{side:.2f}" height="{side:.2f}" fill="#222749"/>
  <path fill="#ff4848" d="{ll_d}"/>
</svg>
'''

svgs["alligo-symbol-light.svg"] = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {side:.2f} {side:.2f}" role="img" aria-label="allígo">
  <rect width="{side:.2f}" height="{side:.2f}" fill="#FFFFFF"/>
  <path fill="#ff4848" d="{ll_d}"/>
</svg>
'''

# «ll» alone, tight bounds (for use where the box is drawn by the UI)
ll_tight = shift(coral, -cx0, -cy0)
svgs["alligo-ll.svg"] = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lw:.2f} {lh:.2f}" role="img" aria-label="allígo">
  <path fill="#ff4848" d="{d_of(ll_tight)}"/>
</svg>
'''

os.makedirs("out", exist_ok=True)
for name, s in svgs.items():
    open(os.path.join("out", name), "w").write(s)

# Overlay version in source coordinates for comparison
open("cmp.svg", "w").write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1774 887" width="1774" height="887">
  <path fill="#222749" d="{d_of(indigo)}"/>
  <path fill="#ff4848" d="{d_of(coral)}"/>
</svg>''')
print("ok", W, H, "symbol side", side)

# Pieces for the animated wordmark (src/ui/AnimatedLogo.tsx): «go» stay upright, «a í» lean, the two bars are paved.
json.dump({
    "viewBox": [round(W, 2), round(H, 2)],
    "upright": d_of(shift(U(glyph_g, glyph_o), -bx0, -by0, SC)),
    "slanted": d_of(shift(U(U(glyph_a, i_stem), i_dot), -bx0, -by0, SC)),
    "bars": [d_of(shift(l1, -bx0, -by0, SC)), d_of(shift(l2, -bx0, -by0, SC))],
}, open(os.path.join("out", "animated-pieces.json"), "w"), indent=1)
