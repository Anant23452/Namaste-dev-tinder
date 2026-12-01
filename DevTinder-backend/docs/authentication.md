# Authentication and authorization

The API uses a signed JWT in a browser cookie. It does not put the signing secret or a user's password in the JWT.

## Components

| Source | Responsibility |
| --- | --- |
| [auth routes](../src/routes/auth.js) | Signup, password hashing, login, and cookie issuance/removal |
| [user model](../src/models/user.js) | bcrypt comparison, JWT creation, and exclusion of password hashes from JSON |
| [session utilities](../src/utils/session.js) | Shared cookie options and JWT/session verification |
| [HTTP middleware](../src/middlewares/auth.js) | Resolve the logged-in user or return `401` |
| [public user serializer](../src/utils/publicUser.js) | Explicit allowlist for user response fields |
| [socket server](../src/utils/socket.js) | Cookie authentication during the handshake and expiry disconnect |
| [chat handlers](../src/utils/chatHandlers.js) | Recheck authentication and derive sender identity server-side |
| [chat access](../src/utils/chatAccess.js) | Require an accepted connection and validate message inputs |

## Request flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Express API
  participant U as User model
  participant D as MongoDB
  B->>A: POST /login with email and password
  A->>D: Find account including password hash
  D-->>A: Account
  A->>U: Compare password with bcrypt
  U-->>A: Password valid
  A-->>B: Safe user JSON and HttpOnly cookie
  B->>A: Protected request with token cookie
  A->>A: Verify signature and maximum age
  A->>D: Find user by verified ID
  D-->>A: Current account
  A-->>B: Authorized response
```

Signup validates the input before hashing the password with bcrypt cost 10. The original password is not saved. Passwords over bcrypt's 72-byte input limit are rejected at signup rather than silently truncated. Login continues to accept existing longer passwords, with a 1,024-character input limit, so this change does not lock out older accounts.

Login normalizes the email, selects the otherwise hidden hash, and compares it with bcrypt. The response uses an explicit field allowlist. Password hashes are neither logged nor returned by signup, login, profile viewing, or profile editing.

## Token and cookie policy

The token is signed with HS256 using server-side `JWT_SECRET`. It contains the account ID and the JWT timing claims. Its expiry and cookie lifetime are both eight hours. Verification also enforces a maximum token age, including for tokens issued before the shorter expiry policy.

The browser stores the `token` cookie. JavaScript cannot read it because it is HttpOnly. Production uses Secure cookies over HTTPS. SameSite is Lax and the path is `/`. The frontend sends credentialed requests and keeps public profile data in Redux.

Missing cookies, invalid signatures, expired tokens, malformed claims, and deleted accounts return `401`. Logout clears the cookie using the same path and protective options. **Logout does not revoke a previously copied JWT on the server.** Persistent revocation is future work.

## Socket.io authorization

The handshake reads the same cookie and verifies it before a connection is accepted. The origin allowlist also applies to WebSocket upgrades.

Before each `joinChat` or `sendMessage` event, the server verifies the session again and checks that the two accounts have an accepted connection. Session expiry disconnects the socket. The sender ID and display name come from the verified account; client-provided `userId`, `firstName`, and `lastName` do not establish identity.

The server validates the target ID, rejects self-chat, and accepts messages of 1–2,000 trimmed characters. Hashing the room name is only a stable room-naming convention; the accepted-connection check provides authorization. HTTP chat history uses the same relationship check.

Events support an optional acknowledgement containing `{ ok: true }` or `{ ok: false, status, error }`. Failures also emit `chatError`. Existing callers can keep passing their older fields, but a valid cookie and accepted connection are required.

## Trust boundaries and limits

- MongoDB and payment credentials stay on the server.
- CORS restricts browser origins; it is not a substitute for JWT verification.
- Production is designed around HTTPS and a same-origin API proxy.
- The tests exercise real HTTP and Socket.io behavior with database operations mocked. They do not prove a deployment's proxy configuration or database concurrency behavior.
- Brute-force rate limits, persistent session revocation, password recovery, and payment verification remain future work.
