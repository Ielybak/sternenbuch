"""Calcul du thème natal : planètes, Ascendant, MC, maisons Placidus, aspects.

Entrée : date + heure locales, latitude/longitude. Le fuseau horaire historique
(heure d'été comprise) est déduit des coordonnées via timezonefinder + zoneinfo.
Éphémérides : JPL DE421 (1900–2050) via Skyfield.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field, asdict
from datetime import datetime, date, time
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from skyfield.api import load_file, load
from skyfield.framelib import ecliptic_frame
from timezonefinder import TimezoneFinder

DATA = Path(__file__).resolve().parent.parent / "data"

SIGNS = ["Widder", "Stier", "Zwillinge", "Krebs", "Löwe", "Jungfrau",
         "Waage", "Skorpion", "Schütze", "Steinbock", "Wassermann", "Fische"]
ELEMENTS = ["Feuer", "Erde", "Luft", "Wasser"] * 3
MODES = ["kardinal", "fix", "veränderlich"] * 4

PLANETS = [  # (clé, nom allemand, corps DE421)
    ("sonne", "Sonne", "sun"),
    ("mond", "Mond", "moon"),
    ("merkur", "Merkur", "mercury"),
    ("venus", "Venus", "venus"),
    ("mars", "Mars", "mars"),
    ("jupiter", "Jupiter", "jupiter barycenter"),
    ("saturn", "Saturn", "saturn barycenter"),
    ("uranus", "Uranus", "uranus barycenter"),
    ("neptun", "Neptun", "neptune barycenter"),
    ("pluto", "Pluto", "pluto barycenter"),
]

ASPECTS = [  # (nom, angle, orbe)
    ("Konjunktion", 0, 8),
    ("Opposition", 180, 8),
    ("Trigon", 120, 7),
    ("Quadrat", 90, 7),
    ("Sextil", 60, 5),
]


@dataclass
class Point:
    key: str
    name: str
    lon: float            # longitude écliptique 0–360
    sign: str = ""
    sign_index: int = 0
    degree: float = 0.0   # degré dans le signe
    house: int | None = None
    retrograde: bool = False

    def __post_init__(self):
        self.lon = float(self.lon) % 360
        self.sign_index = int(self.lon // 30)
        self.sign = SIGNS[self.sign_index]
        self.degree = self.lon - 30 * self.sign_index

    @property
    def label(self) -> str:
        d = int(self.degree)
        m = int(round((self.degree - d) * 60))
        if m == 60:
            d, m = d + 1, 0
        return f"{d}°{m:02d}′ {self.sign}"


@dataclass
class Aspect:
    a: str
    b: str
    kind: str
    orb: float


@dataclass
class Chart:
    birth_local: str
    tz: str
    utc: str
    lat: float
    lon: float
    time_known: bool
    points: dict[str, Point] = field(default_factory=dict)
    cusps: list[float] = field(default_factory=list)   # 12 cuspides (1..12)
    aspects: list[Aspect] = field(default_factory=list)

    def p(self, key: str) -> Point:
        return self.points[key]

    def to_dict(self) -> dict:
        d = asdict(self)
        for k, pt in self.points.items():
            d["points"][k]["label"] = pt.label
        return d

    def element_balance(self) -> dict[str, int]:
        weights = {"sonne": 3, "mond": 3, "asc": 2, "merkur": 1, "venus": 1,
                   "mars": 1, "jupiter": 1, "saturn": 1}
        out = {e: 0 for e in ["Feuer", "Erde", "Luft", "Wasser"]}
        for k, w in weights.items():
            if k in self.points:
                out[ELEMENTS[self.points[k].sign_index]] += w
        return out


@lru_cache(maxsize=1)
def _eph():
    return load_file(str(DATA / "de421.bsp"))


@lru_cache(maxsize=1)
def _ts():
    return load.timescale(builtin=True)


_tf = TimezoneFinder()


def timezone_for(lat: float, lon: float) -> str:
    return _tf.timezone_at(lat=lat, lng=lon) or "Europe/Berlin"


def _norm(x: float) -> float:
    return x % 360.0


def _ra_to_ecl(ra_deg: float, eps: float) -> float:
    """Point de l'écliptique ayant l'ascension droite donnée."""
    r = math.radians(ra_deg)
    return _norm(math.degrees(math.atan2(math.sin(r), math.cos(r) * math.cos(eps))))


def _decl(lon_deg: float, eps: float) -> float:
    return math.asin(math.sin(eps) * math.sin(math.radians(lon_deg)))


def placidus_cusps(ramc: float, lat: float, eps_deg: float) -> list[float]:
    """12 cuspides Placidus (maison 1 = Ascendant, 10 = MC)."""
    eps = math.radians(eps_deg)
    phi = math.radians(lat)
    r = math.radians(ramc)
    mc = _norm(math.degrees(math.atan2(math.sin(r), math.cos(r) * math.cos(eps))))
    asc = _norm(math.degrees(math.atan2(
        math.cos(r), -(math.sin(r) * math.cos(eps) + math.tan(phi) * math.sin(eps)))))

    def solve(frac: float, above: bool) -> float:
        # above : maisons 11/12 (arc diurne depuis le MC) ; sinon 2/3 (arc nocturne depuis l'IC)
        ra = ramc + (frac * 90 if above else 180 - frac * 90)
        for _ in range(60):
            lon = _ra_to_ecl(ra, eps)
            x = math.tan(phi) * math.tan(_decl(lon, eps))
            ad = math.degrees(math.asin(max(-1.0, min(1.0, x))))
            if above:
                new = ramc + frac * (90 + ad)
            else:
                new = ramc + 180 - frac * (90 - ad)
            if abs(((new - ra + 180) % 360) - 180) < 1e-7:
                ra = new
                break
            ra = new
        return _ra_to_ecl(ra, eps)

    c11 = solve(1 / 3, True)
    c12 = solve(2 / 3, True)
    c2 = solve(2 / 3, False)
    c3 = solve(1 / 3, False)
    cusps = [asc, c2, c3, _norm(mc + 180), _norm(c11 + 180), _norm(c12 + 180),
             _norm(asc + 180), _norm(c2 + 180), _norm(c3 + 180), mc, c11, c12]
    return cusps


def house_of(lon: float, cusps: list[float]) -> int:
    for i in range(12):
        a, b = cusps[i], cusps[(i + 1) % 12]
        span = (b - a) % 360
        if (lon - a) % 360 < span:
            return i + 1
    return 12


def compute_chart(birth_date: date, birth_time: time | None, lat: float, lon: float,
                  tz_name: str | None = None) -> Chart:
    """Calcule le thème. Si l'heure est inconnue : 12:00, sans maisons ni Ascendant."""
    time_known = birth_time is not None
    bt = birth_time or time(12, 0)
    tz_name = tz_name or timezone_for(lat, lon)
    local = datetime.combine(birth_date, bt).replace(tzinfo=ZoneInfo(tz_name))
    utc = local.astimezone(ZoneInfo("UTC"))

    ts, eph = _ts(), _eph()
    t = ts.from_datetime(utc)
    t2 = ts.tt_jd(t.tt + 1.0)  # +1 jour pour détecter la rétrogradation
    earth = eph["earth"]

    chart = Chart(birth_local=local.isoformat(), tz=tz_name, utc=utc.isoformat(),
                  lat=lat, lon=lon, time_known=time_known)

    for key, name, body in PLANETS:
        def lon_at(tt):
            _, elon, _ = earth.at(tt).observe(eph[body]).apparent().frame_latlon(ecliptic_frame)
            return elon.degrees
        l1, l2 = lon_at(t), lon_at(t2)
        retro = bool(((l2 - l1 + 540) % 360 - 180) < 0) and key not in ("sonne", "mond")
        chart.points[key] = Point(key, name, l1, retrograde=retro)

    # Nœud nord moyen (Meeus)
    T = (t.tt - 2451545.0) / 36525.0
    node = 125.04452 - 1934.136261 * T + 0.0020708 * T * T + T ** 3 / 450000
    chart.points["mondknoten"] = Point("mondknoten", "Mondknoten", node)

    if time_known:
        eps = 23.439291 - 0.0130042 * T  # obliquité moyenne
        ramc = _norm(t.gast * 15.0 + lon)
        cusps = placidus_cusps(ramc, lat, eps)
        chart.cusps = cusps
        chart.points["asc"] = Point("asc", "Aszendent", cusps[0])
        chart.points["mc"] = Point("mc", "Himmelsmitte", cusps[9])
        for k, pt in chart.points.items():
            if k not in ("asc", "mc"):
                pt.house = house_of(pt.lon, cusps)

    keys = [k for k, *_ in PLANETS] + (["asc", "mc"] if time_known else [])
    for i, a in enumerate(keys):
        for b in keys[i + 1:]:
            if {a, b} == {"asc", "mc"}:
                continue
            diff = abs((chart.points[a].lon - chart.points[b].lon + 180) % 360 - 180)
            for kind, angle, orb in ASPECTS:
                o = abs(diff - angle)
                lim = orb + (2 if "sonne" in (a, b) or "mond" in (a, b) else 0)
                if o <= lim:
                    chart.aspects.append(Aspect(a, b, kind, round(float(o), 2)))
    chart.aspects.sort(key=lambda x: x.orb)
    return chart


def transits(year: int) -> list[dict]:
    """Positions mensuelles des planètes lentes pour la section « ton année »."""
    ts, eph = _ts(), _eph()
    earth = eph["earth"]
    out = []
    for month in range(1, 13):
        t = ts.utc(year, month, 15)
        row = {"month": month}
        for key, name, body in PLANETS[5:]:
            _, elon, _ = earth.at(t).observe(eph[body]).apparent().frame_latlon(ecliptic_frame)
            row[key] = elon.degrees
        out.append(row)
    return out
