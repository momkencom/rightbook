export type MasterDataArchiveAction = "archived" | "reactivated";

export function getMasterDataArchiveAction(active: boolean): MasterDataArchiveAction {
  return active ? "reactivated" : "archived";
}
