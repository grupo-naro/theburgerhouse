"use client";

import { createContext, useContext } from "react";

/** The «Avisar que salió» text saved in Ajustes, handed down by the board (undefined = the factory text). */
export const OnTheWayMessageContext = createContext<string | undefined>(undefined);

export const useOnTheWayMessage = (): string | undefined => useContext(OnTheWayMessageContext);
