import Link from "next/link";
import { Wordmark } from "./Mark";
const REPO = process.env.NEXT_PUBLIC_REPO_URL ?? "https://github.com/0xkinno/restante";
export function Footer() {
  return (
    <footer className="mt-24 border-t rule">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:px-8">
        <div className="space-y-3">
          <Wordmark />
          <p className="max-w-[34ch] text-[15px] text-ink-2">Money for a phone that is switched off waits at the post office, lands when the phone wakes, and comes back if it never does.</p>
          <p className="label">Built on Fiber Network and CKB · Testnet</p>
        </div>
        <nav aria-label="Product" className="space-y-2 text-[15px]">
          <p className="label mb-3">Product</p>
          <Link className="block hover:underline" href="/try">Try it in 60 seconds</Link>
          <Link className="block hover:underline" href="/send">Send</Link>
          <Link className="block hover:underline" href="/phone/new">Use your phone</Link>
          <Link className="block hover:underline" href="/post-office">Post office</Link>
        </nav>
        <nav aria-label="Evidence" className="space-y-2 text-[15px]">
          <p className="label mb-3">Evidence</p>
          <Link className="block hover:underline" href="/proof">Proof</Link>
          <Link className="block hover:underline" href="/verify">Verify a delivery</Link>
          <Link className="block hover:underline" href="/business">Business</Link>
        </nav>
        <nav aria-label="Source" className="space-y-2 text-[15px]">
          <p className="label mb-3">Source</p>
          <a className="block hover:underline" href={REPO}>GitHub</a>
          <a className="block hover:underline" href={`${REPO}#readme`}>Docs</a>
          <span className="block text-ink-2">MIT licence</span>
        </nav>
      </div>
    </footer>
  );
}
