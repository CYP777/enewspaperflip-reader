// Set by `npm run dev` only. Prints password reset links to the log, which would give
// accounts away on a public server.
export const demoMode = () => process.env.DEMO_MODE === '1'
