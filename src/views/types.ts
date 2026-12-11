import type { ISODate, TabId } from '../types';

export interface ViewProps {
  /** The date every view is looking at (shared across tabs). */
  date: ISODate;
  setDate: (date: ISODate) => void;
  today: ISODate;
  goTo: (tab: TabId, date?: ISODate) => void;
}
