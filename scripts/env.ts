// Scripts run outside Next, so read .env.local the way the app would.
try {
  process.loadEnvFile(".env.local");
} catch {
  // No file: rely on the real environment.
}
