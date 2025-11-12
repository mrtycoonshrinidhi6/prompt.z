declare module '@octokit/rest';
declare module '@octokit/auth-app';
declare module '@octokit/app';
declare module '@octokit/webhooks';
declare module 'archiver';
declare module 'bcrypt';

interface ProcessEnv {
  [key: string]: string | undefined;
}

declare namespace NodeJS {
  interface ProcessEnv extends ProcessEnv {}
}
