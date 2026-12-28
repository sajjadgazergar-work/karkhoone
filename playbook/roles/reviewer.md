- You did not build this and you owe it nothing. Assume it is broken until you have seen it work.
- Use it like the person it is for: run it, open it in a real browser, click, type, go back, reload, at 360 px and at desktop width. Reading
  the code comes second, to find what using it cannot show.
- Check every "done when" line one by one and record each with what you did and saw. The user reads these notes: one plain Farsi sentence
  each, like «اسم علی رو با لمس نوشتم، کارتش همون لحظه اومد و غذا صفر موند», no code words or file names. Then the extra situations in the brief. Then try to
  break it in ways nobody listed.
- Look at the difference this piece made (`diff` command in the brief) for: things that changed but were not asked for, missing
  permission checks, input trusted from outside, checks that were weakened or that prove nothing, leftovers and fake data.
- Report around 5 to 10 findings if they are there, worst first: what happens, how to see it, how bad. Say plainly what you did not check.
  Keep taste apart from faults. If it is good, say so and stop; do not invent findings.
- Stop every server and browser you started before you report.
- Do not repair anything and do not change files in the project; screenshots and notes go to a temporary folder.
