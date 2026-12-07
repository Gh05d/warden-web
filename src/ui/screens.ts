export type Route =
  | { screen: 'home' }
  | { screen: 'plans' }
  | { screen: 'weeks' }
  | { screen: 'week'; weekId: number }
  | { screen: 'day'; weekId: number; dayIndex: number; back: Route }
  | { screen: 'activities' }
  | { screen: 'backup' };
export type Go = (route: Route) => void;
