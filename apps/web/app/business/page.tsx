import { MARKET } from "@/lib/market";
import { Reveal } from "@/components/Motion";

const ROWS = [
  ["Who pays", "The sender, 0.5% of the amount, and only when it lands. A return costs nothing."],
  ["Where the fee comes from", "Leg 1 carries amount plus fee to the post office; leg 2 carries the amount to the phone. The difference is the margin."],
  ["Who runs post offices", "Restante first. Then POS agents and phone-charging kiosks that already serve offline villages run their own post office node and earn the fee."],
  ["Unit cost", "On direct channels there is no routing fee. The on-chain cost is the channel opening, shared by every delivery through that channel."],
  ["Defensibility", "The return clock and the delivery record are the hard part. Liquidity placed at post offices near offline users is a network effect."],
  ["Regulation", "Restante never pools money: it is held by a lock only the phone can open. Money transmission licensing still applies past a pilot; legal advice comes before mainnet. Cash in and out needs a licensed partner and is not built."],
];
const GTM = [
  ["1", "Nigeria", "Diaspora and city-to-village senders: nurses, traders and drivers sending home to phones that go dark with the grid."],
  ["2", "Indonesia's remote regions", "Agent networks in villages with patchy power and coverage, where the advisors' banks and telcos already operate."],
  ["3", "Any Fiber wallet", "A receive-while-offline partner for wallets that cannot keep a phone node online."],
];
const ROADMAP = ["Move onto Fiber's Hosted LSP when it leaves release candidate: same delivery states, no hosted phone nodes", "Phone wallet with the Fiber node inside the app", "Stablecoin (RUSD) deliveries", "Agent-run post offices with their own liquidity", "SMS alert when a payment is waiting"];

export default function Business() {
  return (
    <div className="mx-auto max-w-[1100px] px-5 pt-10 md:px-8">
      <p className="label">For investors</p>
      <h1 className="display mt-2 max-w-[20ch] text-[44px] md:text-[60px]">A fee only when the money lands.</h1>
      <Reveal className="mt-10 grid gap-3">{ROWS.map(([k, v]) => <div key={k} className="card grid gap-2 p-5 md:grid-cols-[220px_1fr]"><p className="label">{k}</p><p>{v}</p></div>)}</Reveal>
      <h2 className="display mt-16 text-[40px]">Market</h2>
      <div className="card mt-4 overflow-hidden !p-0"><table className="w-full text-left text-[14.5px]"><tbody>
        {MARKET.map((m) => <tr key={m.claim} className="border-t rule first:border-0"><td className="display px-5 py-3 text-[26px]">{m.value}</td><td className="px-5 py-3">{m.claim}<br /><a className="text-[12.5px] text-ink-2 underline" href={m.url}>{m.source}</a></td></tr>)}
      </tbody></table></div>
      <h2 className="display mt-16 text-[40px]">Go to market</h2>
      <ol className="mt-4 grid gap-3 md:grid-cols-3">{GTM.map(([n, t, b]) => <li key={n} className="card p-5"><p className="mono text-[12px] text-ink-2">0{n}</p><p className="display text-[26px]">{t}</p><p className="mt-1 text-ink-2">{b}</p></li>)}</ol>
      <h2 className="display mt-16 text-[40px]">Roadmap</h2>
      <ol className="mt-4 space-y-2">{ROADMAP.map((r, i) => <li key={r} className="flex gap-4 border-t rule py-3"><span className="mono text-ink-2">0{i + 1}</span><span>{r}</span></li>)}</ol>
      <h2 className="display mt-16 text-[40px]">User validation</h2>
      <p className="mt-2 max-w-[60ch] text-ink-2">Real people are trying the live build on their own phones now. Their answers, with consent, are recorded in EVIDENCE.md in the repository and quoted here once collected.</p>
    </div>
  );
}
