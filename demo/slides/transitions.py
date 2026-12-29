"""Inject PowerPoint Morph transitions into the generated deck.

pptxgenjs has no transition API, so we post-process the slide XML. Morph
goes in an mc:AlternateContent block with a plain fade as the fallback for
renderers that don't know it -- confirmed against a file PowerPoint itself
saved after applying Morph from the ribbon (unzipped and diffed, not
guessed): the element lives in the p159 namespace
(schemas.microsoft.com/office/powerpoint/2015/09/main), not p14
(.../2010/main). Morph shipped years after the 2010-era extensions p14
actually covers, so an earlier version of this script that wrote
p14:morph put the effect in a namespace PowerPoint genuinely supports but
that doesn't define a "morph" element -- PowerPoint matched the Choice
branch (Requires="p14" is satisfied) but found nothing real inside it, so
every affected slide showed "None" in the ribbon rather than falling back
to Fade. Real PowerPoint also declares no mc:Ignorable anywhere --
xmlns:mc and xmlns:p159 live only on mc:AlternateContent and mc:Choice,
self-contained, and the <p:sld> root is untouched.
"""
import shutil
import sys
import zipfile
from pathlib import Path

DECK = Path(sys.argv[1] if len(sys.argv) > 1 else "nobodys-watching-the-agent.pptx")
WORK = Path("unpacked")

# Slides that morph FROM the slide before them (the transition lives on the
# destination slide):
#   3        the problem statement's second beat
#   5, 6     the two beats that build the escalation ladder
#   9, 10    the call, then "where this fits" -- crumbDot/crumbActive share
#            objectNames across 8/9/10 so the breadcrumb carries across.
#            slide 9 also carries an off-canvas ghost copy of slide 10's
#            first card (see fitsCard(s, 0, COL[0] - 5.14) in build.js):
#            every shape slide 10 introduces needs a same-named partner
#            somewhere, or Morph's unmatched-shape fallback pairs it with
#            whatever else is left over by visual similarity -- which is
#            what had paired slide 9's own unmatched code panel with that
#            card (the code panel's border was visibly morphing into the
#            card's border). Fixed and verified against a real
#            PowerPoint-saved file, not guessed.
#   11       "where this fits" card 2 joining card 1 (fitsChrome and each
#            drawn fitsCard share objectNames across 10/11)
#   13, 14   the AI-tooling rows joining one at a time (toolingChrome and
#            each drawn toolingRow share objectNames across 12/13/14)
#   16, 17   the closing build: closeBookend stays put across all three
#            closing slides (15/16/17), closeFindsYou joins on 16, then
#            everything else joins on 17
#
# THIS SET IS HAND-MAINTAINED BY SLIDE INDEX -- every time a slide gets
# added, removed, or reordered in build.js, these numbers have to be
# recomputed by hand or a later slide silently inherits the wrong
# transition. That exact bug shipped once already: cutting the third
# "where this fits" card (old slide 12) shifted every slide after it down
# by one without this file being updated, so the *new* slide 12 (the first
# AI-tooling row, no crumb dots of its own) inherited what was meant for
# the *old* slide 12 (a "where this fits" card slide, full of crumb dots)
# -- MORPH, not FADE. Morph's unmatched-shape fallback then paired one of
# the leftover crumb dots with the tooling row's green checkmark circle by
# visual similarity, producing a red-dot-morphs-into-a-green-circle glitch
# with no code error anywhere to catch it. If a future edit changes the
# slide count again, recompute this whole set from scratch rather than
# patching individual numbers.
MORPH = {3, 5, 6, 9, 10, 11, 13, 14, 16, 17}
# Everything else gets a quiet fade so the deck feels like one surface. 8 is
# a fresh breadcrumb appearance right after the demo (slide 7 has none to
# morph from); 12 and 15 are real topic changes (into the tooling story,
# then into the close), so a fade marks those breaks. 18, 19, and 20 are the
# appendix divider and its two content slides -- outside the timed talk
# entirely, reached only if Q&A calls for them.
FADE = {2, 4, 7, 8, 12, 15, 18, 19, 20}

MC_NS = "http://schemas.openxmlformats.org/markup-compatibility/2006"
P159_NS = "http://schemas.microsoft.com/office/powerpoint/2015/09/main"

# No explicit duration attribute: confirmed against two real PowerPoint-saved
# files that p14:dur ("2010/main", the older numeric-duration extension) gets
# silently dropped on save and was never actually doing anything -- and that
# spd="med" alone already renders as 0.75s for Morph in PowerPoint's own
# ribbon, which is the duration wanted. Matches real PowerPoint's own output
# byte-for-byte rather than carrying an attribute known not to survive.
MORPH_XML = (
    f'<mc:AlternateContent xmlns:mc="{MC_NS}">'
    f'<mc:Choice xmlns:p159="{P159_NS}" Requires="p159">'
    '<p:transition spd="med">'
    '<p159:morph option="byObject"/>'
    "</p:transition>"
    "</mc:Choice>"
    "<mc:Fallback>"
    '<p:transition spd="med"><p:fade/></p:transition>'
    "</mc:Fallback>"
    "</mc:AlternateContent>"
)

FADE_XML = '<p:transition spd="med"><p:fade/></p:transition>'


if WORK.exists():
    shutil.rmtree(WORK)
with zipfile.ZipFile(DECK) as z:
    z.extractall(WORK)

changed = []
for path in sorted((WORK / "ppt" / "slides").glob("slide*.xml")):
    n = int(path.stem.replace("slide", ""))
    xml = path.read_text(encoding="utf-8")
    if "<p:transition" in xml or "p159:morph" in xml:
        continue  # already carries one; don't stack

    if n in MORPH:
        block, label = MORPH_XML, "morph"
    elif n in FADE:
        block, label = FADE_XML, "fade"
    else:
        continue

    # Schema order inside <p:sld> is cSld, clrMapOvr, transition, timing.
    # pptxgenjs writes no <p:timing>, so appending before </p:sld> is correct.
    assert xml.rstrip().endswith("</p:sld>"), f"unexpected tail in {path.name}"
    path.write_text(xml.replace("</p:sld>", block + "</p:sld>"), encoding="utf-8")
    changed.append(f"slide{n}: {label}")

out = Path("out.pptx")
if out.exists():
    out.unlink()
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(WORK.rglob("*")):
        if f.is_file():
            z.write(f, f.relative_to(WORK).as_posix())

shutil.move(str(out), str(DECK))
print("\n".join(changed))
print(f"\n{len(changed)} transitions written into {DECK}")

# Best-effort real-schema check. This is what actually caught the last bug --
# well-formed XML and a clean LibreOffice render both said "fine" while
# PowerPoint itself demanded a repair. If the validator (bundled with the
# pptx skill, not this repo) isn't on this machine, skip quietly rather than
# fail a build over a path that may not exist outside this environment.
validator = Path("/mnt/skills/public/pptx/scripts/office/validate.py")
if validator.exists():
    import subprocess

    result = subprocess.run(
        [sys.executable, str(validator), str(DECK.resolve())],
        cwd=validator.parent,
        capture_output=True,
        text=True,
    )
    print(f"\n{result.stdout.strip()}")
    if result.returncode != 0:
        print(result.stderr.strip(), file=sys.stderr)
        sys.exit(1)
