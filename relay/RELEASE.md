# Relay release runbook

**Status.** Implementation and test infrastructure. No public mobile release or live cloud environment is implied. Keep deployment gated until the checks below are complete.

## API and AWS staging

1. Back up the database and test restoring it. Use separate non-production and production PostgreSQL databases. Apply `python -m api.manage migrate` with a schema owner. Give the API role only schema usage, SELECT on relay_keys and SELECT/INSERT on relay_reviews. Give the operator CLI a separate role for rotation and erasure. Do not grant anonymous access. For a container, build the Dockerfile, inject DATABASE_URL with certificate verification from a secret manager and terminate TLS at a trusted, throttled ingress. Keep the container private.
2. For AWS, supply an existing PostgreSQL RDS Proxy hostname, database name, two private subnets, a client security group, an SNS alarm topic with confirmed subscribers, and a Secrets Manager ARN containing username and password. Configure TLS, inbound TCP 5432 from Lambda to the proxy and private Secrets Manager reachability. Use the default Secrets Manager encryption key or add scoped decrypt access to the role for a customer-managed key. The stack creates billable resources. Review the plan and budget with the account owner.
3. With AWS SAM CLI, Docker and cfn-lint installed, run the following from relay/. The template expects a migrated database. The Lambda package uses Python 3.12 Linux x86_64 dependencies and the runtime's AWS SDK.

```sh
sh infra/prepare.sh
cfn-lint -t infra/template.yaml
sam build --use-container --template-file infra/template.yaml
sam deploy --guided --no-execute-changeset
```

4. Review the changeset, role permissions, reserved concurrency quota and networking. Execute only in the approved account. Check /health and /ready and verify that /me returns 401 without a key. Issue two test identities privately. Repeat an identical submission, change its choice to exercise 409, then repeat under the second identity. Rotate keys, restore a queue and verify counts. Review logs for sensitive data. Verify the 5xx and p95 latency alarms reach the on-call subscriber.
5. If the new API fails, stop rollout, revert to the previous known-good image or CloudFormation package and preserve existing review rows. Reconcile pending clients before any destructive migration. A cached database credential can take up to 60 seconds to refresh.

## Mobile release

1. Configure an Expo project, verify the bundle identifiers and store ownership, and provision signing credentials interactively once. Use EAS remote app versions. Use protected GitHub environment relay-release with required reviewers. Store EXPO_TOKEN there as a secret. Set EAS_PROJECT_ID, EXPO_PUBLIC_RELAY_API, EXPO_PUBLIC_SENTRY_DSN, SENTRY_ORG and SENTRY_PROJECT in both the GitHub environment and EAS production environment. Store SENTRY_AUTH_TOKEN only as an EAS secret for source-map uploads. Configure ASC_APP_ID in GitHub for TestFlight submissions.
Always clear Metro when switching workspaces or changing telemetry. For manual release validation run `npx expo export --clear --platform ios --platform android --output-dir dist/release` followed by `python tests/check_release.py`. The release workflow checks both bundles and requests a fresh EAS build cache. Independently confirm the remote EAS environment values match the GitHub environment.

2. Before enabling telemetry, review consent, data retention, source maps, native crash payloads, SDK privacy disclosures and server-side scrubbing. Verify a controlled exception in staging. Do not log keys, review content or personal data. Configure real privacy and support URLs, account/data deletion procedures, store listings, age ratings, screenshots, entitlements and export declarations before submission.
3. On physical iOS and Android devices, test first launch, app restart in airplane mode, app background/foreground, retry after a lost acknowledgment, sign-out and reauthentication, revoked keys, large text, VoiceOver and TalkBack. Test an upgrade with pending reviews. Compare stored counts on the service. Capture device and OS details with the results. The CI Android practice APK has a disposable debug signature and no live API. Never submit it to a store.
4. After all required checks pass, manually dispatch **Relay signed release** from main with build first. Confirm the artifact starts, connects to the correct backend, and reports symbolicated errors. Provision App Store Connect and Play Console submission credentials in EAS, including any required initial manual upload. Choosing submit-for-testing builds again and requests TestFlight or a draft on the Play internal track. There is no automated public promotion. Inspect each store's processing result before inviting testers.
5. Halt expansion on data loss, access failures, duplicate rows or regressions. Disable invitations, restore the previous backend, fix forward with a higher mobile version, and repeat device QA. Collect consented real usage separately from test traffic.
