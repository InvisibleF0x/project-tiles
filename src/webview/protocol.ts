import { Collection, Logo, Project, ProjectMetadata, SortOrder, TileAction, TileVisibility } from '../domain/model';
import { BulkPatch } from '../domain/ProjectCatalog';
import { Strings } from '../i18n';
import { RemoteOperation } from '../services/git/GitInfoProvider';

/** Project as sent to the webview: logo already resolved to something the browser can render. */
export interface ProjectView extends Omit<Project, 'logo'> {
  logo: Logo | undefined;
  /** Webview URI of the stored or auto-discovered image, if any. */
  logoUri?: string;
  isCurrent: boolean;
}

export interface DashboardSettings {
  openInNewWindow: boolean;
  tileSize: 'normal' | 'compact';
  columns: number;
  showPath: boolean;
  showDescription: boolean;
  showLanguages: boolean;
  showGit: boolean;
  showOpened: boolean;
  sortBy: SortOrder;
}

export interface DashboardState {
  collections: Collection[];
  projects: ProjectView[];
  /** Buttons on every tile. */
  actions: TileAction[];
  meta: Record<string, ProjectMetadata>;
  settings: DashboardSettings;
  /** False when no folder or project is open here (e.g. on a welcome screen). */
  canAddCurrent: boolean;
  /** Which editor hosts the page; drag & drop hints differ. */
  host: 'vscode' | 'jetbrains';
  strings: Strings;
  /** Id of the project whose editor should be open, or 'new' for a fresh one. */
  editing?: string;
  /** Pre-filled values when `editing === 'new'`. */
  draft?: Partial<Project>;
}

export type HostToWebview =
  | { type: 'state'; state: DashboardState }
  | { type: 'meta'; id: string; meta: ProjectMetadata; logoUri?: string }
  | { type: 'busy'; busy: boolean }
  | { type: 'logoPicked'; id: string; fileName: string; logoUri: string }
  | { type: 'folderPicked'; path: string; name: string }
  | { type: 'gitDone'; id: string; op: RemoteOperation };

export interface ProjectPatch {
  name: string;
  path: string;
  description: string;
  logo: Logo;
  languages: string[];
  color: string | undefined;
  collectionId: string | undefined;
  show: TileVisibility | undefined;
  actions: TileAction[];
}

export type WebviewToHost =
  | { type: 'ready' }
  | { type: 'open'; id: string; newWindow: boolean }
  | { type: 'terminal'; id: string }
  | { type: 'runAction'; id: string; actionId: string }
  | { type: 'reveal'; id: string }
  | { type: 'saveProject'; id: string | undefined; patch: ProjectPatch }
  | { type: 'removeProject'; id: string }
  | { type: 'moveProject'; id: string; collectionId: string | undefined; index: number }
  | { type: 'bulkUpdate'; ids: string[]; patch: BulkPatch }
  | { type: 'bulkRemove'; ids: string[] }
  | { type: 'saveCollection'; id: string | undefined; name: string; color: string | undefined; description: string | undefined; actions: TileAction[] }
  | { type: 'saveGlobalActions'; actions: TileAction[] }
  | { type: 'removeCollection'; id: string }
  | { type: 'moveCollection'; id: string; index: number }
  | { type: 'toggleCollection'; id: string; collapsed: boolean }
  | { type: 'setSort'; sortBy: SortOrder }
  | { type: 'pickLogo'; id: string | undefined }
  | { type: 'pickFolder' }
  | { type: 'refresh'; id?: string }
  | { type: 'addCurrent' }
  | { type: 'addRecent' }
  | { type: 'addFolders'; collectionId?: string }
  | { type: 'addSubfolders'; collectionId?: string }
  /** Folders dropped on the page, as file URIs or plain paths taken from the drag data. */
  | { type: 'dropFolders'; uris: string[]; collectionId?: string }
  | { type: 'git'; id: string; op: RemoteOperation };
