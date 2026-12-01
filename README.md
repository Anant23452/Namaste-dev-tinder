# Namaste DevTinder — Code and Study Notes

A course-linked learning repository containing a DevTinder backend and accompanying handwritten/visual study PDFs.

## Start here

| Material | Location |
| --- | --- |
| Backend setup and implemented scope | [DevTinder-backend/README.md](DevTinder-backend/README.md) |
| Authentication and request flow | [DevTinder-backend/docs/authentication.md](DevTinder-backend/docs/authentication.md) |
| Backend notes | [PDF](DevTinder-Notes/DevTinder-Backend-Notes.pdf) |
| Frontend notes | [PDF](DevTinder-Notes/DevTinder-Frontend-Notes.pdf) |
| Full-stack notes | [PDF](DevTinder-Notes/DevTinder-Complete-FullStack-Notes.pdf) |

The root also contains linked frontend/devhub entries. Use the standalone [Devtinder frontend](https://github.com/Anant23452/Devtinder) and its setup instructions rather than assuming those entries provide a complete root application.

## Run the backend

Use Node.js 24.

~~~sh
git clone https://github.com/Anant23452/Namaste-dev-tinder.git
cd Namaste-dev-tinder/DevTinder-backend
npm ci
cp .env.example .env
npm run dev
~~~

Before starting, configure `DB_CONNECTION_SECRET` and a random `JWT_SECRET` in the ignored .env file. The server defaults to port 7777. Production also needs explicit `CLIENT_ORIGINS`, a sufficiently long signing secret, and a correctly configured HTTP/socket proxy.

Razorpay configuration is optional for the basic app. Paid membership and webhook completion must not be inferred from an order endpoint alone; consult the nested README for implemented and unfinished payment behavior.

## Learning and attribution

This repository accompanies the Namaste Node.js / DevTinder learning journey. Course names and source teaching material remain attributable to their creators. Notes and experiments document learning; they do not imply ownership of the original curriculum or production readiness.

For validation commands, regression coverage, environment details, and remaining limitations, follow the backend README.
