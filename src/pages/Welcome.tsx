import { Link } from "react-router-dom";
import { HelpLinks } from "../components/Help";
import { Screen } from "../components/Screen";

export function Welcome() {
  return (
    <Screen>
      <p className="text-sm font-semibold tracking-wide text-cafe">HAVEN</p>
      <h1 className="mt-2 font-display text-5xl leading-tight">A peer space.</h1>
      <p className="mt-4 max-w-xl text-lg">
        For ages 15 to 25 in Singapore. Not a clinic. Not a crisis line. You can
        skip a question, change places, or leave.
      </p>
      <Link
        to="/enter"
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xl bg-ink px-5 py-3 font-semibold text-paper"
      >
        Continue
      </Link>
      <section className="mt-10 rounded-2xl border border-line bg-raised p-4" aria-labelledby="welcome-help">
        <h2 id="welcome-help" className="font-semibold text-help">
          Talk to someone now
        </h2>
        <p className="mt-1 text-soft">HAVEN can’t give crisis support.</p>
        <HelpLinks />
      </section>
    </Screen>
  );
}
