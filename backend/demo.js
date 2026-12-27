// Set by `npm run dev` only. Turns on the mock payment provider and prints password reset
// links to the log, both of which would give accounts or access away on a public server.
export const demoMode = () => process.env.DEMO_MODE === '1'
