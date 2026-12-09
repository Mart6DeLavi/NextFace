export interface NextFaceOptions {
  clientId: string;
  nextfaceUrl?: string;
  redirectUri?: string;
}

export interface AuthorizationOptions {
  state?: string;
  redirectUri?: string;
}

export interface LoginOptions extends AuthorizationOptions {
  redirect?: boolean;
}

export interface AuthorizationResult {
  url: string;
  state: string;
}

export interface CallbackResult {
  code: string;
  state: string | null;
}

export declare class NextFace {
  constructor(options: NextFaceOptions);
  readonly clientId: string;
  readonly nextfaceUrl: string;
  readonly redirectUri?: string;
  authorizationUrl(options?: AuthorizationOptions): AuthorizationResult;
  login(options?: LoginOptions): AuthorizationResult;
  verifyState(state: string | null): boolean;
  handleCallback(search?: string): CallbackResult | null;
}

export default NextFace;
