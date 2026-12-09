export const LIMITS = [
  "Simulated policy evaluation vs lab proof: the PPO agent was trained on a synthetic environment simulator where a fixed rule achieves similar scores; offline replay on captured lab sessions measures action selection, not causal deterrence.",
  "Recorded vs verified actuation: live adaptive actions write bounded flag files inside Cowrie only after actuation confirmation; other decoys run with static built-in file trees.",
  "Heuristic actor labels: bot-vs-human tags, skill tiers, and decision explanations come from deterministic threshold rules rather than explainability from neural weights.",
  "Cluster proxy addressing: NodePort and HAProxy forwarding present bridge/gateway RFC1918 source addresses unless PROXY protocol is enabled per service.",
  "Observational CRDT state: decoy sidecars synchronize observed attacker levels reliably across partitions without mutating firewall blocks on peer nodes.",
];