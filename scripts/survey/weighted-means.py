"""Computes the weighted means of the PASAKJA questionnaire from the encoded responses.

Each CSV in docs/evaluation/responses has one row per respondent (no names) and one column per
statement (I1 to VII4); a blank cell is an unanswered statement and is left out of that mean.
Weighted mean of a statement = sum(f x w) / N, where N counts only the respondents who answered it.
The mean of a characteristic is the average of its statement means, and the overall mean is the
average of the characteristic means, as in the statistical treatment of the reports.
Means are kept as exact fractions and rounded half up to two decimals (4.175 -> 4.18), as when computed by hand.
Usage: python scripts/survey/weighted-means.py docs/evaluation/responses/it-experts.csv [...]
"""
import csv
import sys
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction

PARTS = {
    'I': 'Functional Suitability', 'II': 'Performance Efficiency', 'III': 'Compatibility and Portability',
    'IV': 'Reliability', 'V': 'Usability', 'VI': 'Security', 'VII': 'Maintainability',
}


def f2(x):
    return (Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def interpret(mean):
    mean = f2(mean)
    if mean >= Decimal('4.21'): return 'Strongly Agree'
    if mean >= Decimal('3.41'): return 'Agree'
    if mean >= Decimal('2.61'): return 'Neutral'
    if mean >= Decimal('1.81'): return 'Disagree'
    return 'Strongly Disagree'


rows = []
for path in sys.argv[1:]:
    with open(path, newline='', encoding='utf-8') as f:
        rows += list(csv.DictReader(f))
print(f'Respondents: {len(rows)}')
part_means = {}
for part, name in PARTS.items():
    item_means = []
    for n in range(1, 5):
        answers = [int(r[f'{part}{n}']) for r in rows if r.get(f'{part}{n}', '').strip()]
        if not answers:
            continue
        mean = Fraction(sum(answers), len(answers))
        item_means.append(mean)
        counts = {w: answers.count(w) for w in (5, 4, 3, 2, 1)}
        print(f'  {part}.{n}: N={len(answers)} f(5..1)={list(counts.values())} mean={f2(mean)} {interpret(mean)}')
    if item_means:
        part_means[part] = sum(item_means) / len(item_means)
        print(f'{part}. {name}: {f2(part_means[part])} {interpret(part_means[part])}')
overall = sum(part_means.values()) / len(part_means)
print(f'Overall mean: {f2(overall)} {interpret(overall)}')
