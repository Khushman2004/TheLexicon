import { createContext, useContext } from "react";

export const MistakeContext = createContext({
  entries: [],
  libraryName: "",
  setLibraryContext: () => {},
});

export function useMistakeContext() {
  return useContext(MistakeContext);
}
