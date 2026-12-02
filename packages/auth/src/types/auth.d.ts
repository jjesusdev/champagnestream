// language: TypeScript, file: watched-clone/packages/auth/src/types/auth.d.ts
// Defines standard expectations for OAuth providers used by NextAuth v5
export interface OAuthProviderConfig {
  clientId: string;
  clientSecret: string;
  authorizationUrl: string;
  tokenUrl: string;
  userInfoUrl?: string;
  redirectUri: string;
}

export interface AuthConfig {
  providers: {
    google?: OAuthProviderConfig;
    github?: OAuthProviderConfig;
    discord?: OAuthProviderConfig;
    // Add others as needed
  };
  secret: string; // NextAuth secret
  session: {
    strategy: "jwt" | "database";
  };
  pages: {
    signIn: string;
    // ... other pages
  };
}

// Ensure required environment variables are present during configuration load
export const requiredEnvVars = [
  "AUTH_SECRET",
  "AUTH_URL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "DISCORD_CLIENT_ID",
  "DISCORD_CLIENT_SECRET",
];