// Shared types and the initial state for the manual-add form (T20).
//
// These live OUTSIDE manual-actions.ts on purpose: a "use server" file may only
// export async functions, so the form's state shape and its starting value are
// kept here, in a plain module both the action and the form can import.

export type AddTxnState = {
  status: "idle" | "error" | "success";
  message?: string;
  // Field-level prompts, shown gently next to the field, never as an error wall.
  fieldErrors?: {
    description?: string;
    amount?: string;
    date?: string;
  };
  // Bumped once per successful save. The form watches it to reset itself only
  // when a save actually went through (never on a validation miss).
  successCount: number;
};

export const INITIAL_ADD_TXN_STATE: AddTxnState = {
  status: "idle",
  successCount: 0,
};
