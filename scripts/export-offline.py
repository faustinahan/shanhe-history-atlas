"""Bundle the authored static application into one offline HTML file."""
from pathlib import Path
import base64
import re
import sys

project = Path(__file__).resolve().parents[1]
root = project / 'dist'
destination = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else project.parent / 'china-atlas-offline.html'
html = (root / 'index.html').read_text()
html = re.sub(r'<link rel="stylesheet" href="([^\"]+)">', lambda m: '<style>' + (root / m.group(1).split('?',1)[0]).read_text() + '</style>', html)
html = html.replace('href="./" class="brand"', 'href="?" class="brand"').replace('class="brand" href="./"', 'class="brand" href="?"')
blocks = []
for match in re.finditer(r'<script defer src="([^"]+)"></script>', html):
    filename = match.group(1).split('?', 1)[0]
    script = (root / filename).read_text()
    if filename == 'history.js':
        for photo in sorted([*(root / 'assets').glob('art-*.jpg'), *(root / 'assets').glob('portrait-*')]):
            encoded = base64.b64encode(photo.read_bytes()).decode()
            script = script.replace('"' + photo.name + '"', '"data:image/' + ('png' if photo.suffix=='.png' else 'jpeg') + ';base64,' + encoded + '"')
    if filename == 'assets/relief.js':
        for relief in ['relief-china.webp', 'relief-jingjin.webp']:
            encoded = base64.b64encode((root / 'assets' / relief).read_bytes()).decode()
            script = script.replace(relief, 'data:image/webp;base64,' + encoded)
    if filename == 'assets/history-maps.js':
        for reference in sorted((root / 'assets').glob('reference-*.png')):
            encoded = base64.b64encode(reference.read_bytes()).decode()
            script = script.replace('"' + reference.name + '"', '"data:image/png;base64,' + encoded + '"')
    if filename == 'main.js':
        script = script.replace('href="event-reviews.html#', 'href="https://history.aitina.cn/event-reviews.html#')
        script = script.replace('src="assets/${photo.file}"', 'src="${photo.file}"')
        script = script.replace("'assets/'+tile.file", 'tile.file')
    blocks.append('<script>' + script.replace('</script', '<\\/script') + '</script>')
html = re.sub(r'<script defer src="[^"]+"></script>', '', html)
html = html.replace('</body>', ''.join(blocks) + '</body>')
destination.write_text(html)
print(str(destination))
