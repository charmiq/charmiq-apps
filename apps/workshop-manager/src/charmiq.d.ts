// the part of the `window.charmiq` bridge and the CharmIQ services the Workshop
// Manager uses, as `shared/charmiq.d.ts` and `shared/charmiq-services.d.ts` declare
// them. The Folder carries its own types so that it mounts nothing above itself: a
// copy of it runs wherever it is placed (SEE: shared/Plan.md)
// ********************************************************************************
// == Observable ==================================================================
/** the structural part of an rxjs Observable the bridge answers with */
export interface Observable<T> {
  subscribe(observer: Partial<{
    next: (value: T) => void;
    error: (error: Error) => void;
    complete: () => void;
  }>): { unsubscribe: () => void; };
  subscribe(
    next: (value: T) => void,
    error?: (error: Error) => void,
    complete?: () => void
  ): { unsubscribe: () => void; };

  /** loosely typed for structural compatibility with the real rxjs Observable */
  pipe(...operators: Array<(source: any) => any>): Observable<any>;
}

// == AppState ====================================================================
/** the Application's app-state */
export interface AppStateAPI {
  /** the state as it changes (by this viewer or another), `null` when there is none */
  onChange$: () => Observable<any | null>;
  /** writes the state (JSON-serializable) to the document */
  set: (state: any) => Promise<void>;
  /** the current state (one read), `null` when there is none */
  get: () => Promise<any | null>;
}

// == Capability ==================================================================
/** advertises an app-to-app capability: its methods receive positional arguments */
export type AdvertiseCapability = (
  capability: string,
  methods: Record<string/*method name*/, Function>
) => void;
/** discovers a single provider, narrowed to the shape the caller names */
export type DiscoverCapability = <T = Record<string, (...args: any[]) => any>>(capability: string) => Promise<T>;
/** exports the commands the manifest declares under `charmiq.command`: each method
 *  receives one named-args object matching its `inputSchema` */
export type ExportCommands = (
  methods: Record<string/*method name*/, Function>
) => void;

// == MCP =========================================================================
/** the result of an MCP tool call */
export type McpToolCallResult = Readonly<{
  content: ReadonlyArray<{ type: string; text: string; }>;
  structuredContent?: unknown;
  isError?: boolean;
}>;
export interface CharmIQMcpAPI {
  /** calls a tool on a connected MCP server (the Platform's `vfs` is connected) */
  callTool: (
    connectionName: string,
    toolName: string,
    args?: Record<string, unknown>
  ) => Promise<McpToolCallResult>;
}

// == Signed-In User ==============================================================
/** an Organization the User belongs to: `individual` is their Personal account,
 *  `organization` a Company */
export type ApplicationOrganization = Readonly<{
  id: string;
  name: string;
  type: 'individual' | 'organization';
}>;
/** a feature the User may use: present means granted; a `numeric` one carries its
 *  limit */
export type ApplicationEntitlement =
  | Readonly<{ feature: string; type: 'binary'; }>
  | Readonly<{ feature: string; type: 'numeric'; limit: number; }>;
/** the signed-in User using the Application */
export type ApplicationUser = Readonly<{
  id: string;
  /** the User's name, or `''` when their profile names no one */
  name: string;
  email: string | null;
  imageUrl: string | null;
  userRoles: Readonly<{ [role: string]: true | undefined; }>;
  /** their Personal account and each Company, once each */
  organizations: readonly ApplicationOrganization[];
  /** the active Organization (an entry of `organizations`), or `null` */
  activeOrganizationId: string | null;
  entitlements: Readonly<{ [feature: string]: ApplicationEntitlement | undefined; }>;
}>;

// == Page ========================================================================
/** a color for each of the document's modes: opaque hex, `#rgb` or `#rrggbb` */
export type PageTopColor = Readonly<{ light: string; dark: string; }>;
export interface PageAPI {
  /** asks App mode's page to paint `color` behind the Application, for the
   *  document's mode: the status bar's color on an installed iPhone app. The latest
   *  request wins; nothing is answered */
  setTopColor(color: PageTopColor): void;
}

// == Bridge ======================================================================
/** the members of `window.charmiq` the Workshop Manager calls */
export interface CharmIQAPI {
  appState: AppStateAPI;
  advertise: AdvertiseCapability;
  discover: DiscoverCapability;
  exportCommands: ExportCommands;
  mcp: CharmIQMcpAPI;
  page: PageAPI;
  /** the signed-in User, then each change; `null` when no one is signed in */
  user$: () => Observable<ApplicationUser | null>;
}

declare global {
  interface Window {
    charmiq: CharmIQAPI;
  }
}

// == Services ====================================================================
/** `charmiq.service.command`: runs a Platform Command the manifest's scopes allow */
export interface CharmIQCommandService {
  execute<T = unknown>(request: { id: string; args?: unknown; }): Promise<T>;
}

// ................................................................................
/** a type-ahead search over public User profiles: a Company's Members, or every User
 *  (a caller wanting one address filters the answer to the exact email) */
export type TypeaheadProfileFilter = Readonly<{
  query: string;
  /** only Members of this Company */
  organizationId?: string;
  limit?: number;
}>;
/** a public User profile and its User id */
export type ProfileTuple = Readonly<{
  id: string;
  obj?: Readonly<{
    firstName?: string;
    lastName?: string;
    username?: string;
    email?: string;
    profileImageUrl?: string;
  }>;
}>;
/** `charmiq.service.user-profile` (scope `userProfile.search`) */
export interface CharmIQUserProfileService {
  typeaheadSearchProfiles$(filter: TypeaheadProfileFilter): Observable<readonly ProfileTuple[]>;
}
