"""Pre-render a working first comparison from the validated keyword edition."""
import json
import re
from html import escape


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
    scale = max(total / n for n, _, _, total, *_ in initial)
    bars = []
    for word, (n, _, high, total, *_) in zip(pairs[0], initial):
        value = total / n
        bars.append(
            f'<div class="word-row"><a href="./domainsales/?keyword={word.lower()}&amp;position=start#retail">{escape(word)}…</a>'
            f'<strong>${value:,.2f}</strong><i aria-hidden="true" style="--part:{100 * value / scale:.4f}%"></i>'
            f'<small>{n:,} {"sales" if n > 1 else "sale"} · Top ${high:,}</small></div>')
    return {"WORD_DATA": json.dumps(dict(groups=groups, pairs=pairs, edition=edition)).replace("<", "\\u003c"),
            "WORD_OPTIONS": "".join(options), "WORD_BARS": "".join(bars)}
