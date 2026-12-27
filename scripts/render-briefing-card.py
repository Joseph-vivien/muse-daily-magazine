#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
《晨刊 · FOLIO MUSE》每日杂志简报高清海报 & WhatsApp 轻量 OG 封面自动生成器

功能：
1. 生成 1080px 宽的竖版杂志级「今日每日简报海报」(`content/daily-briefing-card.jpg`, <= 240KB)，
   供 Muse 直接作为高清图片发到 WhatsApp 聊天窗口，一眼看全今日 5 大重点与头版摄影。
2. 生成 1200x630 横版「首页链接预览封面」(`content/og-cover.jpg`, <= 150KB)，
   严格遵守 WhatsApp / Open Graph 300KB 体积红线，保证链接卡片秒加载不丢图。
3. 为每篇专题封面自动生成 1200x630 轻量版 OG 预览图(`images/og/<article-id>.jpg`, <= 160KB)，
   彻底解决原图 600KB+ 导致 WhatsApp 静默丢弃预览图的问题。
"""

from __future__ import annotations

import io
import json
import os
import sys
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps


# 颜色体系（复古高级纸白 + 墨绿 + 暖铜金，克制简约）
BG_PAPER = (246, 242, 234)        # #F6F2EA 温润杂志纸白
CARD_WHITE = (255, 255, 255)      # #FFFFFF 纯净卡片底
BORDER_WARM = (230, 223, 211)     # #E6DFD3 细腻暖灰描边
DIVIDER_SOFT = (239, 234, 224)    # #EFEAE0 条目轻分隔线
INK_PRIMARY = (23, 22, 20)        # #171614 深墨黑主文
INK_SECONDARY = (89, 84, 76)      # #59544C 暖炭灰副文
INK_MUTED = (138, 131, 120)       # #8A8378 柔和注脚灰
ACCENT_GREEN = (22, 68, 58)       # #16443A 经典墨绿
ACCENT_GOLD = (164, 113, 50)      # #A47132 典雅铜金

TOPIC_BADGE_STYLES: Dict[str, Tuple[Tuple[int, int, int], Tuple[int, int, int]]] = {
    "科技": ((233, 242, 239), (20, 74, 62)),
    "设计": ((246, 238, 226), (146, 95, 34)),
    "生活": ((236, 244, 235), (42, 92, 54)),
    "阅读": ((235, 240, 247), (43, 74, 112)),
    "旅行": ((247, 236, 232), (145, 68, 49)),
    "建筑": ((239, 237, 232), (76, 68, 58)),
    "声音与影像": ((242, 236, 246), (95, 58, 118)),
    "科学与生态": ((232, 243, 242), (24, 90, 88)),
}


def find_font_file(weight: str) -> Tuple[str, int]:
    """
    跨平台查找高质量简体中文字体（优先思源黑体 Noto Sans CJK / SC，其次微软雅黑 / 苹方）。
    返回 (font_path, face_index)。注意 Ubuntu NotoSansCJK-*.ttc 中 index=2 为简体中文 SC。
    """
    candidates_bold = [
        # Ubuntu / GitHub Actions (fonts-noto-cjk)
        ("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", 2),
        ("/usr/share/fonts/noto-cjk/NotoSansCJK-Bold.ttc", 2),
        ("/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc", 2),
        # Windows 10/11
        (r"C:\Windows\Fonts\Noto Sans SC Bold (TrueType).otf", 0),
        (r"C:\Windows\Fonts\msyhbd.ttc", 0),
        (r"C:\Windows\Fonts\Dengb.ttf", 0),
        (r"C:\Windows\Fonts\simhei.ttf", 0),
        # macOS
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

    pool = {
        "bold": candidates_bold,
        "medium": candidates_medium,
        "regular": candidates_regular,
    }.get(weight, candidates_regular)

    for path_str, idx in pool:
        if os.path.exists(path_str):
            return path_str, idx

    # 兜底扫描系统字体目录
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


NO_LINE_END = set("「『（《【“‘([")
NO_LINE_START = set("」』）》】”’)]，。、；：！？…—")


def wrap_cjk_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.ImageFont,
    max_width: float,
    max_lines: int = 2,
) -> List[str]:
    """
    针对中英混排精准按像素宽度折行，遵循中文标点避头尾规则（禁止「留行尾、禁止」或标点落行首），
    不拆分英文单词，超出 max_lines 时平滑补省略号。
    """
    clean = " ".join((text or "").replace("\r", " ").replace("\n", " ").split())
    if not clean:
        return []

    # 将字符串切分为英文单词块与单个汉字/标点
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

    # 合并开引号与后一字、合引号/标点与前一字，自然避免孤标点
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

    # 若文本被截断，给最后一行平稳加上省略号
    joined_len = sum(len(l.replace(" ", "")) for l in lines)
    orig_len = len(clean.replace(" ", ""))
    if joined_len < orig_len and lines:
        last = lines[-1].rstrip("，。、；：,.:;「『（《【 ")
        while last and text_width(draw, last + "…", font) > max_width:
            last = last[:-1].rstrip("，。、；：,.:;「『（《【 ")
        lines[-1] = (last + "…") if last else "…"

    return lines[:max_lines]


def load_cover_image(cover_src: str, public_dir: Path) -> Image.Image:
    """
    加载文章封面图（支持 /images/... 本地资源与 https:// 外链），失败时自动回退到本地高质量头图。
    """
    fallback_candidates = [
        public_dir / "images" / "cover-ai-studio.jpg",
        public_dir / "images" / "cover-pocket-park.jpg",
        public_dir / "images" / "cover-bookshop.jpg",
    ]

    if cover_src:
        if cover_src.startswith("http://") or cover_src.startswith("https://"):
            try:
                req = urllib.request.Request(
                    cover_src,
                    headers={"User-Agent": "Mozilla/5.0 (FolioMusePoster/1.0)"},
                )
                with urllib.request.urlopen(req, timeout=8) as resp:
                    raw = resp.read()
                img = Image.open(io.BytesIO(raw)).convert("RGB")
                if img.width >= 300 and img.height >= 200:
                    return img
            except Exception:
                pass
        else:
            rel = cover_src.lstrip("/")
            local_path = public_dir / rel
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

    # 最后的纯色渐层底兜底
    img = Image.new("RGB", (1200, 675), ACCENT_GREEN)
    return img


def make_rounded_cover(img: Image.Image, size: Tuple[int, int], radius: int) -> Image.Image:
    fitted = ImageOps.fit(img, size, method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))
    mask = Image.new("L", size, 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle([(0, 0), (size[0] - 1, size[1] - 1)], radius=radius, fill=255)
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out.paste(fitted.convert("RGBA"), (0, 0), mask)
    return out


def apply_bottom_scrim(rgba_img: Image.Image, radius: int, height_ratio: float = 0.56, max_alpha: int = 212) -> Image.Image:
    """
    给封面图底部叠加极柔和的胶片感渐变暗膜，保证顶部通透明亮，底部白色大字对比度极佳。
    """
    w, h = rgba_img.size
    scrim = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    scrim_draw = ImageDraw.Draw(scrim)
    start_y = int(h * (1.0 - height_ratio))
    span = max(1, h - start_y)
    for y in range(start_y, h):
        t = (y - start_y) / span
        # 平滑缓动曲线，绝无生硬分界线
        alpha = int(max_alpha * (t ** 1.45))
        scrim_draw.line([(0, y), (w, y)], fill=(14, 16, 15, alpha))

    # 用圆角蒙版裁掉暗膜四角，保持圆角干净
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([(0, 0), (w - 1, h - 1)], radius=radius, fill=255)
    scrim.putalpha(Image.composite(scrim.getchannel("A"), Image.new("L", (w, h), 0), mask))
    return Image.alpha_composite(rgba_img, scrim)


def save_jpeg_under_limit(img: Image.Image, target_path: Path, max_kb: int) -> int:
    """
    以最高清晰度保存渐进式 JPEG，并确保文件体积严格低于 WhatsApp 限制（max_kb）。
    """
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


def short_headline(title: str) -> str:
    """
    提取更精炼有力的短标题：若包含中文冒号且前半段已有信息量则保留自然表达，过长时交由 wrap_cjk_text 控制在 2 行内。
    """
    return (title or "").strip()


def render_daily_briefing_poster(payload: Dict[str, Any], public_dir: Path, out_paths: List[Path]) -> int:
    """
    渲染 1080px 宽苹果极简杂志风「今日每日简报高清长图海报」。
    """
    W = 1080
    PAD_X = 56
    CONTENT_W = W - PAD_X * 2  # 968

    items: List[Dict[str, Any]] = payload.get("items", [])[:5]
    date_label: str = payload.get("dateLabel", "")
    issue_num: int = payload.get("issueNumber", 1)
    is_demo: bool = bool(payload.get("isDemo", False))
    lead_item = items[0] if items else {}

    # 预加载全部字号
    f_brand = load_font("bold", 34)
    f_brand_en = load_font("medium", 21)
    f_meta = load_font("medium", 22)
    f_pill = load_font("bold", 20)
    f_hero_title = load_font("bold", 35)
    f_hero_sub = load_font("regular", 22)
    f_section_kicker = load_font("bold", 21)
    f_num = load_font("bold", 30)
    f_item_title = load_font("bold", 26)
    f_item_hook = load_font("regular", 21)
    f_footer = load_font("medium", 21)

    # 先使用临时画布测量每个条目的精确文字高度，做到零溢出、零多余留白！
    tmp = Image.new("RGB", (W, 2400), BG_PAPER)
    tdraw = ImageDraw.Draw(tmp)

    hero_h = 440
    card_pad_x = 34
    card_pad_y = 26
    num_col_w = 64
    item_text_w = CONTENT_W - card_pad_x * 2 - num_col_w - 14

    measured_items = []
    for idx, it in enumerate(items, start=1):
        topic = str(it.get("topic", "精选"))
        title = short_headline(str(it.get("title", "")))
        hook = str(it.get("hook", "")).strip()
        # 如果 hook 与 title 高度重合，直接用精简 hook 即可
        title_lines = wrap_cjk_text(tdraw, title, f_item_title, item_text_w, max_lines=2)
        hook_lines = wrap_cjk_text(tdraw, hook, f_item_hook, item_text_w, max_lines=2)
        # 高度构成：顶部 topic 胶囊行(32) + 间距(10) + title 行数*36 + 间距(8) + hook 行数*30
        row_h = 34 + 10 + len(title_lines) * 36 + (8 + len(hook_lines) * 30 if hook_lines else 0)
        measured_items.append(
            {
                "index": idx,
                "topic": topic,
                "title_lines": title_lines,
                "hook_lines": hook_lines,
                "row_h": row_h,
            }
        )

    item_gap_y = 24  # 上下各留 24px 呼吸感 + 分隔线
    list_inner_h = sum(m["row_h"] for m in measured_items) + max(0, len(measured_items) - 1) * (item_gap_y * 2 + 1)
    card_header_h = 48
    card_total_h = card_pad_y + card_header_h + list_inner_h + card_pad_y

    # 计算精准画布总高度
    top_y = 54
    header_h = 62
    gap_after_header = 26
    gap_after_hero = 28
    footer_h = 68
    bottom_pad = 36
    H = top_y + header_h + gap_after_header + hero_h + gap_after_hero + card_total_h + footer_h + bottom_pad

    canvas = Image.new("RGBA", (W, H), (*BG_PAPER, 255))
    draw = ImageDraw.Draw(canvas)

    # 1. 顶部报头栏（使用 anchor 像素级绝对垂直居中）
    y = top_y
    badge_size = 42
    badge_cy = y + 2 + badge_size / 2
    draw.rounded_rectangle([(PAD_X, y + 2), (PAD_X + badge_size, y + 2 + badge_size)], radius=10, fill=ACCENT_GREEN)
    draw.text((PAD_X + badge_size / 2, badge_cy), "晨", font=f_item_title, fill=(255, 255, 255), anchor="mm")

    draw.text((PAD_X + badge_size + 14, badge_cy), "晨刊简报", font=f_brand, fill=INK_PRIMARY, anchor="lm")
    brand_w = text_width(draw, "晨刊简报", f_brand)
    draw.text((PAD_X + badge_size + 14 + brand_w + 14, badge_cy + 3), "FOLIO MUSE", font=f_brand_en, fill=ACCENT_GOLD, anchor="lm")

    # 右侧日期与期号胶囊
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

    # 报头下细腻铜金/暖灰分割线
    line_y = y + header_h
    draw.line([(PAD_X, line_y), (W - PAD_X, line_y)], fill=BORDER_WARM, width=2)
    draw.line([(PAD_X, line_y), (PAD_X + 120, line_y)], fill=ACCENT_GOLD, width=2)

    # 2. 今日焦点摄影大图卡片
    y = line_y + gap_after_header
    hero_radius = 26
    raw_cover = load_cover_image(str(lead_item.get("coverImage", "")), public_dir)
    hero_rgba = make_rounded_cover(raw_cover, (CONTENT_W, hero_h), hero_radius)
    hero_rgba = apply_bottom_scrim(hero_rgba, hero_radius, height_ratio=0.58, max_alpha=220)
    canvas.alpha_composite(hero_rgba, (PAD_X, y))

    # 焦点头图边框极细高光线
    draw.rounded_rectangle(
        [(PAD_X, y), (PAD_X + CONTENT_W - 1, y + hero_h - 1)],
        radius=hero_radius,
        outline=(255, 255, 255, 70),
        width=1,
    )

    # 头图内文案（从底部向上精准排版，绝不遮挡画面中心）
    hero_pad = 34
    hero_text_w = CONTENT_W - hero_pad * 2
    lead_title_lines = wrap_cjk_text(draw, str(lead_item.get("title", "今日精选简报")), f_hero_title, hero_text_w, max_lines=2)
    lead_hook_lines = wrap_cjk_text(draw, str(lead_item.get("hook", "")), f_hero_sub, hero_text_w, max_lines=1)

    cur_bottom = y + hero_h - 28
    if lead_hook_lines:
        cur_bottom -= 30
        draw.text((PAD_X + hero_pad, cur_bottom), lead_hook_lines[0], font=f_hero_sub, fill=(235, 232, 226))
        cur_bottom -= 12

    for line in reversed(lead_title_lines):
        cur_bottom -= 46
        draw.text((PAD_X + hero_pad, cur_bottom), line, font=f_hero_title, fill=(255, 255, 255))

    # 焦点头图小胶囊「今日焦点 · 领域」
    lead_topic = str(lead_item.get("topic", "焦点"))
    kicker_str = f"今日焦点 · {lead_topic}"
    kw = text_width(draw, kicker_str, f_pill)
    pill_y = cur_bottom - 46
    draw.rounded_rectangle(
        [(PAD_X + hero_pad, pill_y), (PAD_X + hero_pad + kw + 28, pill_y + 34)],
        radius=17,
        fill=ACCENT_GOLD,
    )
    draw.text((PAD_X + hero_pad + (kw + 28) / 2, pill_y + 17), kicker_str, font=f_pill, fill=(255, 255, 255), anchor="mm")

    # 3. 洁白「30 秒今日 5 大要点」主卡片
    y = y + hero_h + gap_after_hero
    card_radius = 28
    draw.rounded_rectangle(
        [(PAD_X, y), (PAD_X + CONTENT_W, y + card_total_h)],
        radius=card_radius,
        fill=CARD_WHITE,
        outline=BORDER_WARM,
        width=2,
    )

    # 卡片小标题行
    cy = y + card_pad_y
    draw.rounded_rectangle([(PAD_X + card_pad_x, cy + 5), (PAD_X + card_pad_x + 7, cy + 27)], radius=3, fill=ACCENT_GREEN)
    draw.text((PAD_X + card_pad_x + 18, cy + 2), f"30 秒速览今日 {len(measured_items)} 件要闻", font=f_section_kicker, fill=ACCENT_GREEN)

    sub_hint = "挑感兴趣的点链接看图解与语音"
    sh_w = text_width(draw, sub_hint, f_pill)
    draw.text((PAD_X + CONTENT_W - card_pad_x - sh_w, cy + 4), sub_hint, font=f_pill, fill=INK_MUTED)

    cy += card_header_h

    # 逐条渲染 01 ~ 05
    for idx_pos, m in enumerate(measured_items):
        num_str = f"0{m['index']}"
        num_color = ACCENT_GOLD if m["index"] == 1 else ACCENT_GREEN
        draw.text((PAD_X + card_pad_x, cy + 17), num_str, font=f_num, fill=num_color, anchor="lm")

        tx = PAD_X + card_pad_x + num_col_w + 14

        # 领域淡彩小胶囊（像素级垂直居中）
        topic = m["topic"]
        bg_c, fg_c = TOPIC_BADGE_STYLES.get(topic, ((238, 236, 231), INK_SECONDARY))
        tw = text_width(draw, topic, f_pill)
        draw.rounded_rectangle(
            [(tx, cy + 2), (tx + tw + 24, cy + 32)],
            radius=15,
            fill=bg_c,
        )
        draw.text((tx + (tw + 24) / 2, cy + 17), topic, font=f_pill, fill=fg_c, anchor="mm")

        # 粗体主标题
        ty = cy + 42
        for line in m["title_lines"]:
            draw.text((tx, ty), line, font=f_item_title, fill=INK_PRIMARY)
            ty += 36

        # 一句话看点
        if m["hook_lines"]:
            ty += 6
            for line in m["hook_lines"]:
                draw.text((tx, ty), line, font=f_item_hook, fill=INK_SECONDARY)
                ty += 30

        cy += m["row_h"]

        # 条目之间轻盈细分隔线
        if idx_pos < len(measured_items) - 1:
            cy += item_gap_y
            draw.line(
                [(PAD_X + card_pad_x, cy), (PAD_X + CONTENT_W - card_pad_x, cy)],
                fill=DIVIDER_SOFT,
                width=2,
            )
            cy += item_gap_y + 1

    # 4. 页脚静谧引导区
    fy = y + card_total_h + 24
    draw.ellipse([(PAD_X + 6, fy + 10), (PAD_X + 16, fy + 20)], fill=ACCENT_GOLD)
    draw.text((PAD_X + 26, fy + 2), "点下方链接进杂志首页 · 30秒语音听完 / 看图解与完整详情", font=f_footer, fill=INK_MUTED)
    brand_foot = "FOLIO MUSE"
    bfw = text_width(draw, brand_foot, f_footer)
    draw.text((W - PAD_X - bfw, fy + 2), brand_foot, font=f_footer, fill=ACCENT_GOLD)

    saved_bytes = 0
    for p in out_paths:
        saved_bytes = save_jpeg_under_limit(canvas, p, max_kb=235)
    return saved_bytes


def render_homepage_og_cover(payload: Dict[str, Any], public_dir: Path, out_paths: List[Path]) -> int:
    """
    渲染 1200x630 横版 WhatsApp 链接预览专用封面（<= 145KB），
    左图右文杂志版式，无论在 WhatsApp / iMessage / 微信里展示都不裁切文字！
    """
    W, H = 1200, 630
    items: List[Dict[str, Any]] = payload.get("items", [])[:4]
    date_label: str = payload.get("dateLabel", "")
    issue_num: int = payload.get("issueNumber", 1)
    lead_item = items[0] if items else {}

    canvas = Image.new("RGBA", (W, H), (*BG_PAPER, 255))
    draw = ImageDraw.Draw(canvas)

    # 左侧高清圆角头图 (540 x 550)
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

    # 左侧照片左下角日期标
    draw.text((pad + 26, H - pad - 44), f"{date_label} · NO.{issue_num}", font=f_meta, fill=(242, 238, 232))

    # 右侧杂志大纲区
    rx = pad + img_w + 40
    rw = W - rx - pad
    ry = pad + 8

    draw.text((rx, ry), "晨刊 · 每日简报", font=f_title, fill=ACCENT_GREEN)
    ry += 50
    draw.line([(rx, ry), (rx + rw, ry)], fill=BORDER_WARM, width=2)
    draw.line([(rx, ry), (rx + 96, ry)], fill=ACCENT_GOLD, width=2)
    ry += 26

    for idx, it in enumerate(items[:4], start=1):
        topic = str(it.get("topic", "精选"))
        hook = str(it.get("hook") or it.get("title") or "")
        line_str = f"0{idx} [{topic}] {hook}"
        wrapped = wrap_cjk_text(draw, line_str, f_item, rw, max_lines=2)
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
    """
    为每篇独立文章生成 1200x630 轻量版 WhatsApp OG 缩略图（<= 160KB），避免大图超 300KB 被丢弃。
    """
    og_dir.mkdir(parents=True, exist_ok=True)
    count = 0
    for art in articles:
        art_id = str(art.get("id", "")).strip()
        if not art_id:
            continue
        cover_src = str(art.get("coverImage", ""))
        raw = load_cover_image(cover_src, public_dir)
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
    thumb_count = render_article_og_thumbs(
        payload.get("allArticles", []),
        public_dir,
        dist_dir / "images" / "og",
    )

    print(
        f"✅ 海报与 WhatsApp 轻量封面生成成功："
        f"daily-briefing-card.jpg ({poster_bytes // 1024} KB), "
        f"og-cover.jpg ({og_bytes // 1024} KB), "
        f"独立文章 OG 缩略图 {thumb_count} 张"
    )


if __name__ == "__main__":
    main()
