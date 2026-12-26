import { graphql } from "~/gql";

/** メール通知用。allowlist の現在の登録状態 */
export const GET_ALLOWED_USER = graphql(`
  query GetAllowedUser($id: ID!) {
    allowedUser(id: $id) {
      id
      isAllowed
      updatedAtTimestamp
    }
  }
`);
