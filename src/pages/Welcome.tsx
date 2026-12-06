import { Link } from "react-router-dom";
import { HelpLinks } from "../components/Help";
import { Screen } from "../components/Screen";
import { WindowSeat } from "../components/WindowSeat";

export function Welcome() {
  return (
    <Screen>
      <section className="grid overflow-hidden rounded-3xl border border-line bg-raised sm:grid-cols-[1.25fr_1fr]" aria-labelledby="welcome-title">
        <div className="order-2 p-5 sm:order-1 sm:p-7">
          <p className="eyebrow">Welcome in</p>
          <h1 id="welcome-title" className="mt-2 max-w-[13ch] font-display text-4xl leading-[1.06] sm:text-5xl">A place to sit together.</h1>
          <p className="mt-4 text-soft">
            A peer space for ages 15–25 in Singapore. You can listen, chat, skip a question, or leave.
            HAVEN isn’t a clinic or a crisis line.
          </p>
          <Link to="/enter" className="mt-5 inline-flex min-h-11 items-center gap-3 rounded-xl bg-ink px-5 py-2.5 font-semibold text-paper">
            Continue to sign in <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="order-1 h-32 bg-[#eadfcf] sm:order-2 sm:h-full" aria-hidden="true">
          <div className="mx-auto h-full max-w-[11rem] sm:max-w-none"><WindowSeat /></div>
        </div>
      </section>
      <section className="entry-card mt-5" aria-labelledby="welcome-help">
        <p className="eyebrow">No account needed</p>
        <h2 id="welcome-help" className="mt-1 font-display text-2xl text-help">
          Talk to someone now
        </h2>
        <p className="mt-1 text-soft">These services are independent of HAVEN.</p>
        <HelpLinks />
      </section>
    </Screen>
  );
}
