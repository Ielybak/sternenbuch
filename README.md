# Lenas Sternenbuch

Livre d'astrologie personnalisé (PDF) vendu via un quiz en allemand.

- `engine/` : moteur Python. Calcul du thème (Skyfield + DE421, maisons Placidus, fuseaux historiques),
  rédaction des chapitres par « Lena » via l'API Claude, mise en page WeasyPrint (A5, roue astrale SVG).
- `engine/samples/sabine/` : profil fictif et textes du livre exemple.

## Fabriquer un livre

```bash
cd engine
pip install -r requirements.txt
# Avec des textes déjà écrits (aucun appel API) :
python build_book.py --profile samples/sabine/profile.json --texts samples/sabine --out out/sabine.pdf
# Rédaction complète par l'API Claude (ANTHROPIC_API_KEY dans l'environnement) :
python build_book.py --profile samples/sabine/profile.json --out out/sabine.pdf
```

Polices : Cormorant Garamond, EB Garamond, Inter (SIL OFL), DejaVu Sans (licence libre Bitstream Vera).
Éphémérides : JPL DE421 (domaine public).
