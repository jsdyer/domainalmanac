"""Pre-render a working first comparison from the validated keyword edition."""
import json
import re
from html import escape
from decimal import Decimal, ROUND_HALF_UP


def average(record):
    if not record:
        return None
    return (Decimal(str(record[3])) / record[0]).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def heading(words, records, position):
    a, b = map(average, records)
    if a is None or b is None:
        return f"Words at the {position}"
    if a == b:
        return f"Same average at the {position}"
    return f"{escape(words[0 if a > b else 1])} leads at the {position}"


def word_panel(folder, edition, pairs):
    groups = {}
    options = []
    if not pairs:
        raise ValueError("Choose at least one keyword pair")
    for index, pair in enumerate(pairs):
        if (not isinstance(pair, list) or len(pair) != 2 or
                not all(isinstance(w, str) and re.fullmatch("[A-Za-z0-9]{1,100}", w) for w in pair)
                or pair[0].lower() == pair[1].lower()):
            raise ValueError("Each pair needs two distinct words")
        options.append(f'<option value="{index}">{" vs ".join(pair)}</option>')
        for name in pair:
            word = name.lower()
            if word not in groups:
                data = json.loads((folder / "keywords" / (word[0] + ".json")).read_text())
                if word not in data:
                    raise ValueError(f"No saved retail data for {word}")
                groups[word] = data[word]
    initial = [groups[w.lower()]["start"] for w in pairs[0]]
    endings = [groups[w.lower()].get("end") for w in pairs[0]]
    preview = []
    for word, record in zip(pairs[0], endings):
        value = average(record)
        price = f"${value:,.2f}" if value is not None else "—"
        count = f'{record[0]:,} {"sales" if record[0] > 1 else "sale"}' if record else "No matching record"
        preview.append(f'<div><span>…{escape(word)}</span><strong>{price}</strong><small>{count}</small></div>')
    scale = max(total / n for n, _, _, total, *_ in initial)
    bars = []
    for word, record in zip(pairs[0], initial):
        n, _, high, total, *_ = record
        value = total / n
        bars.append(
            f'<div class="word-row"><a href="./domainsales/?keyword={word.lower()}&amp;position=start#retail">{escape(word)}…</a>'
            f'<strong>${average(record):,.2f}</strong><i aria-hidden="true" style="--part:{100 * value / scale:.4f}%"></i>'
            f'<small>{n:,} {"sales" if n > 1 else "sale"} · Top ${high:,}</small></div>')
    return {"WORD_DATA": json.dumps(dict(groups=groups, pairs=pairs, edition=edition)).replace("<", "\\u003c"),
            "WORD_TITLE": heading(pairs[0], initial, "start"),
            "ALT_TITLE": heading(pairs[0], endings, "end"), "ALT_PRICES": "".join(preview),
            "WORD_OPTIONS": "".join(options), "WORD_BARS": "".join(bars)}
