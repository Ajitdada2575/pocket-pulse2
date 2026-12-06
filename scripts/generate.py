"""Build the two fictional innings from curated T20 over-by-over play."""
import json
from pathlib import Path

teams = [
    dict(id="mmb", short="MMB", name="Mumbai Mariners", players="Ari Varen,Niv Dastur,Tej Kavan,Rian Sorey,Kai Nerul,Dev Avari,Mir Tavik,Om Keral,Lio Baren,Jay Sovik,Adi Ravel".split(",")),
    dict(id="chc", short="CHC", name="Chennai Chargers", players="Ish Velan,Vihaan Kespal,Ravi Daren,Sam Nesan,Neel Torai,Yan Athis,Kri Vadin,Deo Lavar,Nik Orel,Rey Tavon,Uma Saran".split(","))
]
innings = [
    "104041 014206 401014 160410 40410W 014410 610421 104141 102640 4014W1 041412 162104 401140 114W20 410641 021410 4021W1 612140 104041 16W241",
    "401041 601024 104104 41061W 104041 621410 410102 140614 1024W1 041401 410241 101604 401142 104W41 601214 401021 4011W1 410241 061041"
]
events = []
for number, script in enumerate(innings, 1):
    batting, fielding = teams[number - 1], teams[2 - number]
    target = events[-1]["score"] + 1 if number == 2 else None
    score = 0
    wickets = 0
    strike, nonstrike, next_batter = 0, 1, 2
    totals = [0] * 11
    overs = script.split()
    if target:
        subtotal = sum(int(x) for x in script if x.isdigit()) + 2
        # Build a last over that needs 8 and wins off the last legal ball.
        delta = target - 8 - subtotal
        for i in range(len(overs)):
            if delta == 0:
                break
            base, replacement = ("0", "1") if delta > 0 else ("1", "0")
            if base in overs[i]:
                overs[i] = overs[i].replace(base, replacement, 1)
                delta += -1 if delta > 0 else 1
        assert delta == 0
        overs.append("1W2014")
    for over, plays in enumerate(overs):
        bowler = fielding["players"][6 + [0,1,2,1,0,2,3,4,3,4,2,3,4,2,4,3,0,1,0,1][over]]
        legal = 0
        for result in (("X" if over in (2, 12) else "") + plays):
            extras = int(result == "X")
            legal += int(not extras)
            balls = over * 6 + legal
            runs = int(result) if result.isdigit() else 0
            wicket = result == "W"
            wicket_type = ["caught", "bowled", "lbw"][wickets % 3] if wicket else None
            batter = batting["players"][strike]
            before = totals[strike]
            totals[strike] += runs
            milestone = next((m for m in (50, 100) if before < m <= totals[strike]), None)
            score += runs + extras
            wickets += int(wicket)
            if wicket:
                factual = f"{batter} is {wicket_type} for {before}."
                strike, next_batter = next_batter, next_batter + 1
            elif extras:
                factual = f"{bowler} sends down a wide."
            else:
                call = {0:"plays out a dot ball",1:"takes a single",2:"comes back for two",4:"finds the rope for four",6:"clears the rope for six"}[runs]
                factual = f"{batter} {call}."
                if milestone:
                    factual += f" {batter} reaches {milestone}."
                if runs % 2:
                    strike, nonstrike = nonstrike, strike
            needed = max(0, target - score) if target else None
            remaining = 120 - balls
            rate = round(needed * 6 / remaining, 2) if target and remaining else (0 if needed == 0 else None)
            events.append(dict(ballIndex=len(events),innings=number,team=batting["id"],over=over,ball=legal if not extras else legal+1,legalBalls=balls,batter=batter,bowler=bowler,runs=runs,extras=extras,wicket=wicket,wicketType=wicket_type,score=score,wickets=wickets,target=target,requiredRate=rate,milestone=milestone,text=factual))
        strike, nonstrike = nonstrike, strike

Path(__file__).resolve().parents[1].joinpath("data/match.json").write_text(json.dumps(dict(venue="Harbour Oval",teams=teams,events=events), indent=2)+"\n")
