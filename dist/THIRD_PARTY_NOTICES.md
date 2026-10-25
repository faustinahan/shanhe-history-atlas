# Third-party notices

## Historical Basemaps

André Ourednik and contributors: https://github.com/aourednik/historical-basemaps . Source pinned to commit da7a4b735ecef70aebdc9c73e409d8a2500d50f3. GPL-3.0; full license in LICENSE. This edition includes screened entities from 18 actual-year snapshots (-300 through 1815), not an interpolated historical border series. Selected geometries were simplified, numeric coordinates rounded, and ring winding corrected for D3 without moving retained vertices. Mistimed and unverified features were withheld, not silently renamed to fit a date. Metadata preserves exact source year, original properties, narrow reference window, source links and feature-specific shortcomings. See [POLITY_SOURCES.md](POLITY_SOURCES.md) for the full audit, selection method, licensing and withheld datasets. A reference window does not assert unchanged borders within the whole interval. This prototype and derivative history-map data are distributed under GPL-3.0-or-later.

## Independent historical reference maps

These images are displayed separately, with their actual reference date, author and license. They are not georeferenced to the interactive terrain and are never used as coordinate or exact daily-control evidence. Images are redistributed without raster changes.

- 秦帝国前210年独立史图 — Yeu Ninje / Itsmine，2006；Nguyen1310 于2014年更新；Wikimedia Commons — CC BY-SA 3.0（从双许可中采用） — https://commons.wikimedia.org/wiki/File:Qin_empire_210_BCE.png
- 三国262年：郡及郡治独立参考图 — Zhoudadudu，2023；依据《中国历史地图集》及HydroSHEDS DEM — CC BY-SA 4.0 — https://commons.wikimedia.org/wiki/File:ThreeKingdoms262.png
- 元时期全图：北京大学历史地理资料页 — 北京大学城市与环境学院地理数据平台 — 官方页面限制复制与传播；本包仅链接，不复制地图或GIS数据 — https://geodata.pku.edu.cn/lishidili/411.html
- 宋、金、西夏与大理：绍兴和议后格局对照 — Yeu Ninje原图；Mozzan、Kanguole等矢量化及翻译；Wikimedia Commons，1280像素缩略图 — CC BY-SA 3.0 — https://commons.wikimedia.org/wiki/File:China_-_Southern_Song_Dynasty-en.svg

## Natural Earth

Physical land and lake geometries: Natural Earth 1:50m physical land and lakes, feature subset intersecting East Asia. These are natural geometry, not national boundaries. Rivers: 1:50m rivers plus 1:10m local Hai/Yongding river lines. Modern physical geography does not reconstruct historical river courses, shorelines or jurisdiction.

Selected physical region labels and summits: ne_10m_geography_regions_polys and ne_10m_geography_regions_elevation_points. Labels use selected anchors; they do not draw landform boundaries. Editorial alternate anchors avoid map overlays. Everest 8848.86m and selected Taibai/Beijing peaks use official sources linked in assets/terrain.js; other approximate heights are marked. Terrain raster is separately sourced.

Public domain: https://www.naturalearthdata.com/about/terms-of-use/
Data: https://github.com/nvkelso/natural-earth-vector
Physical labels: https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-physical-labels/

## D3 v7.9.0

Copyright 2010–2023 Mike Bostock. ISC license.

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## Museum illustrations

The Cleveland Museum of Art Open Access collection. The 11 selected images are marked CC0 in collection metadata. Object captions retain dates, object identities and gallery links. These are material-culture references, never asserted to depict a selected event. Rights information: https://www.clevelandart.org/open-access . Metadata is retained in content/illustrations.json.

- 良渚文化玉璧 — https://clevelandart.org/art/1917.974 — 克利夫兰艺术博物馆 · CC0
- 新石器时代甘肃陶瓶 — https://clevelandart.org/art/1930.333 — 克利夫兰艺术博物馆 · CC0
- 商代青铜鼎 — https://clevelandart.org/art/1960.288 — 克利夫兰艺术博物馆 · CC0
- 东周青铜钟 — https://clevelandart.org/art/1962.44 — 克利夫兰艺术博物馆 · CC0
- 西汉熊形席镇 — https://clevelandart.org/art/1994.203 — 克利夫兰艺术博物馆 · CC0
- 北魏礼佛僧人像 — https://clevelandart.org/art/1962.213 — 克利夫兰艺术博物馆 · CC0
- 唐代鸾鸟花卉纹镜 — https://clevelandart.org/art/1973.74 — 克利夫兰艺术博物馆 · CC0
- 南宋《货郎图》 — https://clevelandart.org/art/1963.582 — 克利夫兰艺术博物馆 · CC0
- 元代《九歌图》 — https://clevelandart.org/art/1959.138 — 克利夫兰艺术博物馆 · CC0
- 明代成化斗彩婴戏杯 — https://clevelandart.org/art/1957.61 — 克利夫兰艺术博物馆 · CC0
- 清初《四季山水册》一页 — https://clevelandart.org/art/1955.302.8 — 克利夫兰艺术博物馆 · CC0

## Mapzen / Tilezen terrain surface

Modern hypsometric color and hillshade rasters derived from Terrarium elevation tiles hosted in the AWS Open Data Terrain Tiles registry. Full upstream provider attributions and processing/resolution notes: [TERRAIN_ATTRIBUTION.md](TERRAIN_ATTRIBUTION.md) in the deployed assets. Source registry: https://registry.opendata.aws/terrain-tiles/. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey; global ETOPO1 data courtesy of NOAA. Accessed 2026-10-22. See `scripts/build-relief.py` for reproducible processing.

## 人物图像

新增23幅公有领域及CC0人物图像，作者、绘制年代、来源和逐图许可见 [IMAGE_CREDITS.md](IMAGE_CREDITS.md) 及 content/portraits-early.json、content/portraits-late.json。
