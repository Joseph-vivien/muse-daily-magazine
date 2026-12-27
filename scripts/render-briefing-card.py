#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
《晨刊 · FOLIO MUSE》定版「版式 01 · 复古高级杂志 + 右侧醒目核心数字角标」自动生成器

功能：
1. 生成 1080px 宽的定版高清杂志海报(`content/daily-briefing-card.jpg`, <= 235KB)：
   - 温润纸白底 + 墨绿铜金报头 + 大圆角今日头版摄影图
   - 白色卡片内排布 01–05 彩色领域胶囊 + 粗体短标题 + 一句人话看点
   - 每条右侧自动提炼醒目核心数据方格（如 82.6% / 12.8万 / HBM4E / -520万 / 70%），扫一眼抓重点！
2. 生成 1200x630 横版「首页链接预览封面」(`content/og-cover.jpg`, <= 145KB)。
3. 为每篇独立专题生成 1200x630 轻量版 OG 预览图(`images/og/<article-id>.jpg`, <= 155KB)。
"""

from __future__ import annotations

import io
import json
import os
import re
import sys
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Tuple

from PIL import Image, ImageDraw, ImageFont, ImageOps


# 复古高级杂志主色板（版式 01 纸白墨绿铜金 + 版式 04 朱红数据高亮）
BG_PAPER = (246, 242, 234)        # #F6F2EA 温润杂志纸白
CARD_WHITE = (255, 255, 255)      # #FFFFFF 纯净卡片底
STAT_BG = (249, 246, 240)         # #F9F6F0 右侧数据方格底
BORDER_WARM = (228, 220, 208)     # #E4DCD0 细腻暖灰描边
DIVIDER_SOFT = (239, 234, 224)    # #EFEAE0 条目轻分隔线
INK_PRIMARY = (23, 22, 20)        # #171614 深墨黑主文
INK_SECONDARY = (89, 84, 76)      # #59544C 暖炭灰副文
INK_MUTED = (138, 131, 120)       # #8A8378 柔和注脚灰
ACCENT_GREEN = (22, 68, 58)       # #16443A 经典墨绿
ACCENT_GOLD = (164, 113, 50)      # #A47132 典雅铜金
ACCENT_RED = (196, 44, 44)        # #C42C2C 报刊朱红（高亮冲击数字）

TOPIC_BADGE_STYLES: Dict[str, Tuple[Tuple[int, int, int], Tuple[int, int, int]]] = {
    "科技": ((233, 242, 239), (20, 74, 62)),
    "设计": ((246, 238, 226), (146, 95, 34)),
    "生活": ((236, 244, 235), (38, 92, 54)),
    "阅读": ((235, 240, 247), (43, 74, 112)),
    "旅行": ((247, 236, 232), (145, 68, 49)),
    "建筑": ((239, 237, 232), (76, 68, 58)),
    "声音与影像": ((242, 236, 246), (95, 58, 118)),
    "科学与生态": ((232, 243, 242), (24, 90, 88)),
}

NO_LINE_END = set("「『（《【“‘([")
NO_LINE_START = set("」』）》】”’)]，。、；：！？…—")


def compact_topic(topic: str) -> str:
    if topic == "科学与生态":
        return "生态"
    if topic == "声音与影像":
        return "影音"
    return topic


def find_font_file(weight: str) -> Tuple[str, int]:
    """
    跨平台查找高质量简体中文字体（Ubuntu NotoSansCJK-*.ttc index=2 为简体 SC；Windows Noto Sans SC / 微软雅黑）。
    """
    candidates_bold = [
        ("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", 2),
        ("/usr/share/fonts/noto-cjk/NotoSansCJK-Bold.ttc", 2),
        ("/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc", 2),
        (r"C:\Windows\Fonts\Noto Sans SC Bold (TrueType).otf", 0),
        (r"C:\Windows\Fonts\msyhbd.ttc", 0),
        (r"C:\Windows\Fonts\Dengb.ttf", 0),
        (r"C:\Windows\Fonts\simhei.ttf", 0),
        ("/System/Library/Fonts/PingFang.ttc", 4),
    ]
    candidates_medium = [
        ("/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc", 2),
        ("/usr/share/fonts/noto-cjk/NotoSansCJK-Medium.ttc", 2),
        ("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", 2),
        (r"C:\Windows\Fonts\Noto Sans SC Medium (TrueType).otf", 0),
        (r"C:\Windows\Fonts\msyhbd.ttc", 0),
        (r"C:\Windows\Fonts\msyh.ttc", 0),
        (r"C:\Windows\Fonts\Deng.ttf", 0),
        ("/System/Library/Fonts/PingFang.ttc", 2),
    ]
    candidates_regular = [
        ("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", 2),
        ("/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc", 2),
        ("/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc", 2),
        (r"C:\Windows\Fonts\Noto Sans SC (TrueType).otf", 0),
        (r"C:\Windows\Fonts\msyh.ttc", 0),
        (r"C:\Windows\Fonts\Deng.ttf", 0),
        (r"C:\Windows\Fonts\simhei.ttf", 0),
        ("/System/Library/Fonts/PingFang.ttc", 0),
    ]

    pool = {"bold": candidates_bold, "medium": candidates_medium, "regular": candidates_regular}.get(
        weight, candidates_regular
    )
    for path_str, idx in pool:
        if os.path.exists(path_str):
            return path_str, idx

    for search_dir in ["/usr/share/fonts", r"C:\Windows\Fonts"]:
        if os.path.isdir(search_dir):
            for root, _, files in os.walk(search_dir):
                for fname in files:
                    low = fname.lower()
                    if any(k in low for k in ["notosanscjk", "notosanssc", "wqy", "msyh", "simhei"]):
                        idx = 2 if "notosanscjk" in low and low.endswith(".ttc") else 0
                        return os.path.join(root, fname), idx
    return "", 0


def load_font(weight: str, size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    path_str, idx = find_font_file(weight)
    if path_str:
        try:
            return ImageFont.truetype(path_str, size=size, index=idx)
        except Exception:
            try:
                return ImageFont.truetype(path_str, size=size)
            except Exception:
                pass
    return ImageFont.load_default()


def text_width(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.ImageFont) -> float:
    bbox = draw.textbbox((0, 0), text, font=font)
    return float(bbox[2] - bbox[0])


def wrap_cjk_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.ImageFont,
    max_width: float,
    max_lines: int = 2,
) -> List[str]:
    """中英混排精准按像素折行，遵循中文标点避头尾规则。"""
    clean = " ".join((text or "").replace("\r", " ").replace("\n", " ").split())
    if not clean:
        return []

    tokens: List[str] = []
    buf = ""
    for ch in clean:
        if ch.isascii() and (ch.isalnum() or ch in ".-_%+/"):
            buf += ch
        else:
            if buf:
                tokens.append(buf)
                buf = ""
            tokens.append(ch)
    if buf:
        tokens.append(buf)

    grouped: List[str] = []
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok in NO_LINE_END and i + 1 < len(tokens):
            grouped.append(tok + tokens[i + 1])
            i += 2
            continue
        if tok in NO_LINE_START and grouped:
            grouped[-1] = grouped[-1] + tok
            i += 1
            continue
        grouped.append(tok)
        i += 1

    lines: List[str] = []
    current = ""
    for tok in grouped:
        if not current and tok == " ":
            continue
        candidate = current + tok
        if text_width(draw, candidate, font) <= max_width:
            current = candidate
        else:
            if not current:
                part = ""
                for c in tok:
                    if text_width(draw, part + c, font) <= max_width:
                        part += c
                    else:
                        if part:
                            lines.append(part)
                        part = c
                current = part
            else:
                lines.append(current.rstrip())
                current = tok.lstrip()
        if len(lines) >= max_lines:
            break

    if current and len(lines) < max_lines:
        lines.append(current.rstrip())

    joined_len = sum(len(l.replace(" ", "")) for l in lines)
    orig_len = len(clean.replace(" ", ""))
    if joined_len < orig_len and lines:
        last = lines[-1].rstrip("，。、；：,.:;「『（《【 ")
        while last and text_width(draw, last + "…", font) > max_width:
            last = last[:-1].rstrip("，。、；：,.:;「『（《【 ")
        lines[-1] = (last + "…") if last else "…"

    return lines[:max_lines]


def extract_stat_badge(item: Dict[str, Any]) -> Tuple[str, str, bool]:
    """
    自动为每条资讯提炼右侧醒目大数字角标 (big_stat, short_note, is_alert_red)。
    优先提取百分比 / 万级数字 / 关键型号词 / 中文比例词（如七成、三步），确保每篇新稿都能精准抓重点！
    """
    if item.get("statValue"):
        return str(item["statValue"])[:8], str(item.get("statNote") or "核心焦点")[:6], True

    title = str(item.get("title") or "")
    hook = str(item.get("hook") or "")
    combined = f"{hook} {title}"

    # 1. 优先捕捉极具冲击力的百分比（如果有多个百分比，往往第二个是反转结果如 95.6% -> 82.6%）
    pcts = re.findall(r"(\d+(?:\.\d+)?%)", combined)
    if pcts:
        val = pcts[-1]
        if "失守" in combined or "失败" in combined or "撤回" in combined:
            return val, "多轮失守", True
        if "降" in combined or "跌" in combined or "少" in combined:
            return f"-{val}", "同比下降", True
        if "回收" in combined:
            return val, "高效回收", False
        return val, "关键比例", True

    # 2. 万 / 亿 / 倍 等大数字
    big_num = re.search(r"(少了|减少|增长|超|约)?\s*(\d+(?:\.\d+)?\s*(?:万亿|亿|万|倍))", combined)
    if big_num:
        prefix = "-" if big_num.group(1) in ("少了", "减少") else ""
        val = prefix + big_num.group(2).replace(" ", "")
        if "幻觉" in combined or "假" in combined or "不存在" in combined:
            return val, "幻觉引用", True
        if "游客" in combined:
            return val, "游客变化", True
        return val, "核心规模", True

    # 3. 中文比例词（七成 / 八成 / 三步 等）
    cn_pct = re.search(r"(一成|两成|三成|四成|五成|六成|七成|八成|九成)", combined)
    if cn_pct:
        cn_map = {"一成": "10%", "两成": "20%", "三成": "30%", "四成": "40%", "五成": "50%", "六成": "60%", "七成": "70%", "八成": "80%", "九成": "90%"}
        val = cn_map[cn_pct.group(1)]
        note = "稀土回收" if "稀土" in combined else "关键占比"
        return val, note, False

    # 4. 关键科技/产品英文代号（如 HBM4E / GPT-5 / Claude 等）
    code_match = re.search(r"\b([A-Z]{2,}[0-9]+[A-Z0-9]*)\b", combined)
    if code_match:
        note = "提前量产" if "量产" in combined else "焦点动态"
        return code_match.group(1)[:7], note, False

    # 5. 其他带单位数字（GB / Gbps / 年 / 天 / 小时 / 层）
    unit_match = re.search(r"(\d+(?:\.\d+)?\s*(?:Gbps|GB|TB|层|天|小时|分钟|年))", combined)
    if unit_match and not re.match(r"^20\d{2}年$", unit_match.group(1)):
        return unit_match.group(1).replace(" ", "")[:7], "关键指标", False

    # 兜底：显示领域与序号焦点
    return f"#{item.get('index', 1)}", compact_topic(str(item.get("topic", "焦点"))), False


def load_cover_image(cover_src: str, public_dir: Path) -> Image.Image:
    fallback_candidates = [
        public_dir / "images" / "cover-ai-studio.jpg",
        public_dir / "images" / "cover-pocket-park.jpg",
        public_dir / "images" / "cover-bookshop.jpg",
    ]
    if cover_src:
        if cover_src.startswith("http://") or cover_src.startswith("https://"):
            try:
                req = urllib.request.Request(cover_src, headers={"User-Agent": "Mozilla/5.0 (FolioMusePoster/2.0)"})
                with urllib.request.urlopen(req, timeout=8) as resp:
                    raw = resp.read()
                img = Image.open(io.BytesIO(raw)).convert("RGB")
                if img.width >= 300 and img.height >= 200:
                    return img
            except Exception:
                pass
        else:
            local_path = public_dir / cover_src.lstrip("/")
            if local_path.exists():
                try:
                    return Image.open(local_path).convert("RGB")
                except Exception:
                    pass
    for fb in fallback_candidates:
        if fb.exists():
            try:
                return Image.open(fb).convert("RGB")
            except Exception:
                pass
    return Image.new("RGB", (1200, 675), ACCENT_GREEN)


def make_rounded_cover(img: Image.Image, size: Tuple[int, int], radius: int) -> Image.Image:
    fitted = ImageOps.fit(img, size, method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([(0, 0), (size[0] - 1, size[1] - 1)], radius=radius, fill=255)
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out.paste(fitted.convert("RGBA"), (0, 0), mask)
    return out


def apply_bottom_scrim(rgba_img: Image.Image, radius: int, height_ratio: float = 0.56, max_alpha: int = 216) -> Image.Image:
    w, h = rgba_img.size
    scrim = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    scrim_draw = ImageDraw.Draw(scrim)
    start_y = int(h * (1.0 - height_ratio))
    span = max(1, h - start_y)
    for y in range(start_y, h):
        t = (y - start_y) / span
        alpha = int(max_alpha * (t ** 1.45))
        scrim_draw.line([(0, y), (w, y)], fill=(14, 16, 15, alpha))
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([(0, 0), (w - 1, h - 1)], radius=radius, fill=255)
    scrim.putalpha(Image.composite(scrim.getchannel("A"), Image.new("L", (w, h), 0), mask))
    return Image.alpha_composite(rgba_img, scrim)


def save_jpeg_under_limit(img: Image.Image, target_path: Path, max_kb: int) -> int:
    target_path.parent.mkdir(parents=True, exist_ok=True)
    rgb = img.convert("RGB")
    for q in [88, 84, 80, 76, 72, 66, 60]:
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=q, optimize=True, progressive=True, subsampling=1)
        data = buf.getvalue()
        if len(data) <= max_kb * 1024 or q == 60:
            target_path.write_bytes(data)
            return len(data)
    return target_path.stat().st_size


def render_daily_briefing_poster(payload: Dict[str, Any], public_dir: Path, out_paths: List[Path]) -> int:
    """
    渲染定版「版式 01 · 复古高级杂志 + 右侧醒目核心数字角标」(1080px 宽，<= 235KB)。
    """
    W = 1080
    PAD_X = 52
    CONTENT_W = W - PAD_X * 2  # 976

    items: List[Dict[str, Any]] = payload.get("items", [])[:5]
    date_label: str = payload.get("dateLabel", "")
    issue_num: int = payload.get("issueNumber", 1)
    is_demo: bool = bool(payload.get("isDemo", False))
    lead_item = items[0] if items else {}

    f_brand = load_font("bold", 34)
    f_brand_en = load_font("medium", 21)
    f_meta = load_font("medium", 21)
    f_pill = load_font("bold", 19)
    f_hero_title = load_font("bold", 34)
    f_hero_sub = load_font("regular", 21)
    f_section_kicker = load_font("bold", 21)
    f_num = load_font("bold", 29)
    f_item_title = load_font("bold", 25)
    f_item_hook = load_font("regular", 20)
    f_stat_big = load_font("bold", 31)
    f_stat_mid = load_font("bold", 26)
    f_stat_note = load_font("medium", 17)
    f_footer = load_font("medium", 20)

    tmp = Image.new("RGB", (W, 2400), BG_PAPER)
    tdraw = ImageDraw.Draw(tmp)

    hero_h = 390
    card_pad_x = 30
    card_pad_y = 24
    num_col_w = 56
    stat_box_w = 178
    stat_gap = 20
    item_text_w = CONTENT_W - card_pad_x * 2 - num_col_w - 14 - stat_box_w - stat_gap  # 648px 宽

    measured_items = []
    for idx, it in enumerate(items, start=1):
        topic = str(it.get("topic", "精选"))
        short_tp = compact_topic(topic)
        title = str(it.get("title", "")).strip()
        hook = str(it.get("hook", "")).strip()
        stat_val, stat_note, is_red = extract_stat_badge({**it, "index": idx})

        title_lines = wrap_cjk_text(tdraw, title, f_item_title, item_text_w, max_lines=2)
        hook_lines = wrap_cjk_text(tdraw, hook, f_item_hook, item_text_w, max_lines=2)
        text_h = 32 + 10 + len(title_lines) * 34 + (6 + len(hook_lines) * 28 if hook_lines else 0)
        row_h = max(text_h, 114)
        measured_items.append(
            {
                "index": idx,
                "topic": topic,
                "short_topic": short_tp,
                "title_lines": title_lines,
                "hook_lines": hook_lines,
                "stat_val": stat_val,
                "stat_note": stat_note,
                "is_red": is_red,
                "row_h": row_h,
            }
        )

    item_gap_y = 20
    list_inner_h = sum(m["row_h"] for m in measured_items) + max(0, len(measured_items) - 1) * (item_gap_y * 2 + 1)
    card_header_h = 46
    card_total_h = card_pad_y + card_header_h + list_inner_h + card_pad_y

    top_y = 48
    header_h = 60
    gap_after_header = 24
    gap_after_hero = 24
    footer_h = 62
    bottom_pad = 30
    H = top_y + header_h + gap_after_header + hero_h + gap_after_hero + card_total_h + footer_h + bottom_pad

    canvas = Image.new("RGBA", (W, H), (*BG_PAPER, 255))
    draw = ImageDraw.Draw(canvas)

    # 1. 报头栏（复古高级杂志）
    y = top_y
    badge_size = 42
    badge_cy = y + 2 + badge_size / 2
    draw.rounded_rectangle([(PAD_X, y + 2), (PAD_X + badge_size, y + 2 + badge_size)], radius=10, fill=ACCENT_GREEN)
    draw.text((PAD_X + badge_size / 2, badge_cy), "晨", font=f_item_title, fill=(255, 255, 255), anchor="mm")

    draw.text((PAD_X + badge_size + 14, badge_cy), "晨刊简报", font=f_brand, fill=INK_PRIMARY, anchor="lm")
    brand_w = text_width(draw, "晨刊简报", f_brand)
    draw.text((PAD_X + badge_size + 14 + brand_w + 14, badge_cy + 3), "FOLIO MUSE", font=f_brand_en, fill=ACCENT_GOLD, anchor="lm")

    meta_str = f"{date_label} · NO.{issue_num}" + (" · 演示" if is_demo else "")
    mw = text_width(draw, meta_str, f_meta)
    pill_pad_x = 20
    pill_h = 38
    pill_x0 = W - PAD_X - mw - pill_pad_x * 2
    pill_top = badge_cy - pill_h / 2
    draw.rounded_rectangle(
        [(pill_x0, pill_top), (W - PAD_X, pill_top + pill_h)],
        radius=19,
        fill=(255, 255, 255),
        outline=BORDER_WARM,
        width=1,
    )
    draw.text(((pill_x0 + W - PAD_X) / 2, badge_cy), meta_str, font=f_meta, fill=INK_SECONDARY, anchor="mm")

    line_y = y + header_h
    draw.line([(PAD_X, line_y), (W - PAD_X, line_y)], fill=BORDER_WARM, width=2)
    draw.line([(PAD_X, line_y), (PAD_X + 120, line_y)], fill=ACCENT_GOLD, width=2)

    # 2. 今日焦点摄影大图
    y = line_y + gap_after_header
    hero_radius = 24
    raw_cover = load_cover_image(str(lead_item.get("coverImage", "")), public_dir)
    hero_rgba = make_rounded_cover(raw_cover, (CONTENT_W, hero_h), hero_radius)
    hero_rgba = apply_bottom_scrim(hero_rgba, hero_radius, height_ratio=0.58, max_alpha=220)
    canvas.alpha_composite(hero_rgba, (PAD_X, y))

    hero_pad = 32
    hero_text_w = CONTENT_W - hero_pad * 2
    lead_title_lines = wrap_cjk_text(draw, str(lead_item.get("title", "今日精选简报")), f_hero_title, hero_text_w, max_lines=2)
    lead_hook_lines = wrap_cjk_text(draw, str(lead_item.get("hook", "")), f_hero_sub, hero_text_w, max_lines=1)

    cur_bottom = y + hero_h - 24
    if lead_hook_lines:
        cur_bottom -= 28
        draw.text((PAD_X + hero_pad, cur_bottom), lead_hook_lines[0], font=f_hero_sub, fill=(235, 232, 226))
        cur_bottom -= 10
    for line in reversed(lead_title_lines):
        cur_bottom -= 44
        draw.text((PAD_X + hero_pad, cur_bottom), line, font=f_hero_title, fill=(255, 255, 255))

    lead_topic = str(lead_item.get("topic", "焦点"))
    kicker_str = f"今日焦点 · {lead_topic}"
    kw = text_width(draw, kicker_str, f_pill)
    pill_y = cur_bottom - 44
    draw.rounded_rectangle([(PAD_X + hero_pad, pill_y), (PAD_X + hero_pad + kw + 28, pill_y + 34)], radius=17, fill=ACCENT_GOLD)
    draw.text((PAD_X + hero_pad + (kw + 28) / 2, pill_y + 17), kicker_str, font=f_pill, fill=(255, 255, 255), anchor="mm")

    # 3. 纯白高定卡片（左侧 01–05 领域与人话要点 + 右侧醒目核心大数字方格！）
    y = y + hero_h + gap_after_hero
    draw.rounded_rectangle(
        [(PAD_X, y), (PAD_X + CONTENT_W, y + card_total_h)],
        radius=26,
        fill=CARD_WHITE,
        outline=BORDER_WARM,
        width=2,
    )

    cy = y + card_pad_y
    draw.rounded_rectangle([(PAD_X + card_pad_x, cy + 4), (PAD_X + card_pad_x + 7, cy + 26)], radius=3, fill=ACCENT_GREEN)
    draw.text((PAD_X + card_pad_x + 18, cy + 15), f"30 秒速览今日 {len(measured_items)} 件要闻", font=f_section_kicker, fill=ACCENT_GREEN, anchor="lm")

    sub_hint = "点下方对应编号链接直达详情 ↓"
    draw.text((PAD_X + CONTENT_W - card_pad_x, cy + 15), sub_hint, font=f_pill, fill=ACCENT_GOLD, anchor="rm")
    cy += card_header_h

    for idx_pos, m in enumerate(measured_items):
        num_str = f"0{m['index']}"
        num_color = ACCENT_GOLD if m["index"] == 1 else ACCENT_GREEN
        draw.text((PAD_X + card_pad_x, cy + 16), num_str, font=f_num, fill=num_color, anchor="lm")

        tx = PAD_X + card_pad_x + num_col_w + 14

        # 彩色领域小胶囊
        bg_c, fg_c = TOPIC_BADGE_STYLES.get(m["topic"], ((238, 236, 231), INK_SECONDARY))
        tw = text_width(draw, m["short_topic"], f_pill)
        draw.rounded_rectangle([(tx, cy + 1), (tx + tw + 24, cy + 31)], radius=15, fill=bg_c)
        draw.text((tx + (tw + 24) / 2, cy + 16), m["short_topic"], font=f_pill, fill=fg_c, anchor="mm")

        # 粗体主标题
        ty = cy + 40
        for line in m["title_lines"]:
            draw.text((tx, ty), line, font=f_item_title, fill=INK_PRIMARY)
            ty += 34

        # 一句话人话看点
        if m["hook_lines"]:
            ty += 4
            for line in m["hook_lines"]:
                draw.text((tx, ty), line, font=f_item_hook, fill=INK_SECONDARY)
                ty += 28

        # 右侧醒目核心大数字方格（版式 04 精髓融合进版式 01！）
        bx1 = PAD_X + CONTENT_W - card_pad_x
        bx0 = bx1 - stat_box_w
        box_h = 104
        by0 = cy + max(2, (m["row_h"] - box_h) // 2)
        by1 = by0 + box_h
        is_red = m["is_red"] and idx_pos < 2
        stat_border = (232, 206, 202) if is_red else BORDER_WARM
        stat_fill = (253, 246, 245) if is_red else STAT_BG
        draw.rounded_rectangle([(bx0, by0), (bx1, by1)], radius=16, fill=stat_fill, outline=stat_border, width=1)

        sval = m["stat_val"]
        sfont = f_stat_big if len(sval) <= 5 else f_stat_mid
        scolor = ACCENT_RED if is_red else ACCENT_GREEN
        draw.text(((bx0 + bx1) / 2, by0 + 38), sval, font=sfont, fill=scolor, anchor="mm")
        draw.text(((bx0 + bx1) / 2, by0 + 76), m["stat_note"], font=f_stat_note, fill=INK_SECONDARY, anchor="mm")

        cy += m["row_h"]

        if idx_pos < len(measured_items) - 1:
            cy += item_gap_y
            draw.line([(PAD_X + card_pad_x, cy), (PAD_X + CONTENT_W - card_pad_x, cy)], fill=DIVIDER_SOFT, width=2)
            cy += item_gap_y + 1

    # 4. 页脚静谧引导
    fy = y + card_total_h + 22
    draw.ellipse([(PAD_X + 6, fy + 10), (PAD_X + 16, fy + 20)], fill=ACCENT_GOLD)
    draw.text((PAD_X + 26, fy + 15), "点消息里对应编号 01–05 短链直达该篇 · 30秒语音与完整图解", font=f_footer, fill=INK_MUTED, anchor="lm")
    draw.text((W - PAD_X, fy + 15), "FOLIO MUSE", font=f_footer, fill=ACCENT_GOLD, anchor="rm")

    saved_bytes = 0
    for p in out_paths:
        saved_bytes = save_jpeg_under_limit(canvas, p, max_kb=235)
    return saved_bytes


def render_homepage_og_cover(payload: Dict[str, Any], public_dir: Path, out_paths: List[Path]) -> int:
    """渲染 1200x630 横版 WhatsApp 链接预览专用封面（<= 145KB）。"""
    W, H = 1200, 630
    items: List[Dict[str, Any]] = payload.get("items", [])[:4]
    date_label: str = payload.get("dateLabel", "")
    issue_num: int = payload.get("issueNumber", 1)
    lead_item = items[0] if items else {}

    canvas = Image.new("RGBA", (W, H), (*BG_PAPER, 255))
    draw = ImageDraw.Draw(canvas)

    pad = 40
    img_w = 530
    img_h = H - pad * 2
    raw_cover = load_cover_image(str(lead_item.get("coverImage", "")), public_dir)
    left_img = make_rounded_cover(raw_cover, (img_w, img_h), 24)
    left_img = apply_bottom_scrim(left_img, 24, height_ratio=0.45, max_alpha=185)
    canvas.alpha_composite(left_img, (pad, pad))

    f_kicker = load_font("bold", 20)
    f_title = load_font("bold", 34)
    f_item = load_font("bold", 24)
    f_meta = load_font("medium", 20)

    draw.text((pad + 26, H - pad - 44), f"{date_label} · NO.{issue_num}", font=f_meta, fill=(242, 238, 232))

    rx = pad + img_w + 40
    rw = W - rx - pad
    ry = pad + 8
    draw.text((rx, ry), "晨刊 · 每日简报", font=f_title, fill=ACCENT_GREEN)
    ry += 50
    draw.line([(rx, ry), (rx + rw, ry)], fill=BORDER_WARM, width=2)
    draw.line([(rx, ry), (rx + 96, ry)], fill=ACCENT_GOLD, width=2)
    ry += 26

    for idx, it in enumerate(items[:4], start=1):
        topic = compact_topic(str(it.get("topic", "精选")))
        hook = str(it.get("hook") or it.get("title") or "")
        wrapped = wrap_cjk_text(draw, f"0{idx} [{topic}] {hook}", f_item, rw, max_lines=2)
        for wl in wrapped:
            draw.text((rx, ry), wl, font=f_item, fill=INK_PRIMARY if idx == 1 else INK_SECONDARY)
            ry += 34
        ry += 16
        if ry > H - pad - 60:
            break

    draw.text((rx, H - pad - 34), "30 秒看懂今天 5 件值得知道的事 · FOLIO MUSE", font=f_kicker, fill=ACCENT_GOLD)

    saved_bytes = 0
    for p in out_paths:
        saved_bytes = save_jpeg_under_limit(canvas, p, max_kb=145)
    return saved_bytes


def render_article_og_thumbs(articles: List[Dict[str, Any]], public_dir: Path, og_dir: Path) -> int:
    og_dir.mkdir(parents=True, exist_ok=True)
    count = 0
    for art in articles:
        art_id = str(art.get("id", "")).strip()
        if not art_id:
            continue
        raw = load_cover_image(str(art.get("coverImage", "")), public_dir)
        fitted = ImageOps.fit(raw, (1200, 630), method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))
        save_jpeg_under_limit(fitted, og_dir / f"{art_id}.jpg", max_kb=155)
        count += 1
    return count


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: render-briefing-card.py <briefing-meta.json>", file=sys.stderr)
        sys.exit(1)

    meta_path = Path(sys.argv[1])
    payload = json.loads(meta_path.read_text(encoding="utf-8"))
    public_dir = Path(payload["publicDir"])
    dist_dir = Path(payload["distDir"])

    poster_paths = [
        dist_dir / "content" / "daily-briefing-card.jpg",
        public_dir / "content" / "daily-briefing-card.jpg",
    ]
    og_cover_paths = [
        dist_dir / "content" / "og-cover.jpg",
        public_dir / "content" / "og-cover.jpg",
    ]

    poster_bytes = render_daily_briefing_poster(payload, public_dir, poster_paths)
    og_bytes = render_homepage_og_cover(payload, public_dir, og_cover_paths)
    thumb_count = render_article_og_thumbs(payload.get("allArticles", []), public_dir, dist_dir / "images" / "og")

    print(
        f"✅ 定版海报(01+04数字角标)生成成功："
        f"daily-briefing-card.jpg ({poster_bytes // 1024} KB), "
        f"og-cover.jpg ({og_bytes // 1024} KB), "
        f"独立文章 OG 缩略图 {thumb_count} 张"
    )


if __name__ == "__main__":
    main()
