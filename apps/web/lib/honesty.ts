export const REAL_TABLE = [
  { part: "Fiber payments", status: "Real", detail: "Every send moves CKB on Fiber testnet through fnn v0.10.1 nodes: leg 1 sender to post office, leg 2 post office to phone, on one payment hash." },
  { part: "Phone switched off", status: "Real", detail: "The power button stops and starts the phone's Fiber node process. While it is off, the post office has no peer to pay." },
  { part: "The phone's secret", status: "Real", detail: "Made in your browser with crypto.getRandomValues and kept in IndexedDB. Only its hash is sent until the phone opens the envelope." },
  { part: "Phone node", status: "Hosted", detail: "In this build each phone's Fiber node runs beside the post office, and the phone hands the key to its own node at the moment of delivery. Next: the node inside the phone app." },
  { part: "Sender wallets", status: "Demo", detail: "Ifeoma and a second sender are demo Fiber nodes funded from the testnet faucet. A judge with their own node can pay leg 1 from it." },
  { part: "Supply-band replay", status: "Compressed", detail: "Outage schedules follow NERC band hours, with one hour played as one minute. Labelled wherever it appears." },
  { part: "Cash in and cash out", status: "Not built", detail: "Naira or rupiah in and out needs a licensed partner." },
  { part: "Mainnet", status: "Not built", detail: "Testnet only." },
] as const;
