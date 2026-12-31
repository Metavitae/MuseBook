import { requireOptionalNativeModule } from "expo";

export interface FolderItem { uri: string; name: string; folder: boolean }
interface Native { list(uri: string, waitMs: number): Promise<{ items: FolderItem[]; loading: boolean }> }

/** null where the native part isn't there. */
export const MoonbookFolder = requireOptionalNativeModule<Native>("MoonbookFolder");
