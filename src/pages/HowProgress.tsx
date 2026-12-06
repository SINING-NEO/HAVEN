import { Link } from "react-router-dom";
import { Screen } from "../components/Screen";

export function HowProgress() {
  return (
    <Screen>
      <Link to="/progress" className="text-sm underline">
        Your progress
      </Link>
      <h1 className="mt-2 font-display text-4xl">How progress works</h1>
      <div className="mt-4 space-y-4">
        <p>
          Progress is private. Rooms, names, and the people list never show it. It is not
          spendable, and there is no ranking.
        </p>
        <p>
          Contribution goes up when someone thanks you for how you showed up. Receptiveness
          goes up when you thank someone else. One thank-you does not give both to the same
          person.
        </p>
        <p>
          You can thank someone after you have both taken part in the conversation. Each
          pair can exchange one thank-you in each direction per day. There is a daily limit.
          Past that, the thank-you can still be sent and progress stays where it is.
        </p>
        <p>New accounts build progress slowly. This limits fake accounts.</p>
        <h2 className="font-semibold">What never changes progress</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Sending a message, a long message, or a difficult story.</li>
          <li>A crisis, a diagnosis, or a detailed account of harm. Those do not raise progress.</li>
          <li>Staying online, opening HAVEN every day, or keeping a streak.</li>
          <li>Talking with the host.</li>
          <li>Entering a room, or choosing how you want to spend the visit.</li>
          <li>Using Help, blocking, or reporting.</li>
          <li>Any ranking of how hard someone’s time has been. That does not exist.</li>
        </ul>
      </div>
    </Screen>
  );
}
