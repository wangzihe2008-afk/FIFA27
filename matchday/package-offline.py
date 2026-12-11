"""Bundle the Vite production build as a self-contained, double-clickable HTML file."""
from pathlib import Path
import re
from base64 import b64encode
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
dist = root / "dist"
page = (dist / "index.html").read_text()
for artwork in (dist / "assets").glob("*.webp"):
    url = "/" + artwork.relative_to(dist).as_posix()
    page = page.replace(url, "data:image/webp;base64," + b64encode(artwork.read_bytes()).decode("ascii"))

script = re.search(r'<script[^>]*src="([^"]+)"[^>]*></script>', page)
bundle = (dist / script.group(1).lstrip("/")).read_text()
license_text = (root / "node_modules/phaser/LICENSE.md").read_text()
bundle = bundle.replace("</script", "<\\/script")
inline = '<script type="module">\n/*\n' + license_text + '\n*/\n' + bundle + '</script>'
page = page.replace(script.group(0), "").replace("</body>", inline + "</body>")
output = dist / "FIFA27-Kick-Off.html"
output.write_text(page)
with ZipFile(dist / "FIFA27-Kick-Off.zip", "w", ZIP_DEFLATED) as release:
    release.write(output, output.name)
