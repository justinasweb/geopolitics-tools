// The homepage's click counts: one Fathom event for each group of links, never one for each link. A group is an element
// with data-gt-event (src/scripts/events.ts counts a click on a link inside it). The names are the whole record: no
// page, no link, no person.
export const HOME_EVENTS = {
  tool: 'home: tool',
  questionCard: 'home: question card',
  questionList: 'home: question list',
  tryLink: 'home: try link',
  topic: 'home: topic',
  country: 'home: country',
  ranking: 'home: ranking',
} as const;
