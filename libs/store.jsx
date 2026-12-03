import { configureStore } from "@reduxjs/toolkit";
import exploreReducer, { dataReceived } from "../features/exploreSlice";

// Redux Toolkit's dev-only checks walk the whole state on every action. The
// explore result rows (thousands of plain API objects) made each pass take
// ~100ms, so skip just those rows; everything else is still checked.
const skipRows = { ignoredPaths: ["explore.data"] };

export const store = configureStore({
  reducer: {
    explore: exploreReducer,
  },
  middleware: getDefaultMiddleware => getDefaultMiddleware({
    serializableCheck: { ...skipRows, ignoredActions: [dataReceived.type] },
    immutableCheck: skipRows,
  }),
});
