# AWS architecture and Terraform plan

**Status: planned.** Nothing in this document is deployed. The app runs today as a Next.js project configured for Vercel (`vercel.json`), with a Netlify config also in the repo. There are no Terraform files, AWS accounts, or AWS resources checked in here.

This plan is a single-region, low-traffic hosting shape for the current app. Several routes are server-rendered (`/home`, `/forecast`, `/channels`, `/harbors`, `/shores`, `/status`), so a static S3 website alone is not enough.

## Region

Everything in this plan stays in **us-west-2**. No multi-region failover.

## Request path

```text
Route 53 (DNS)
    -> CloudFront (HTTPS)
         -> S3          static assets (_next/static, public files)
         -> Lambda      Next.js server render and server functions
```

- **Route 53** holds the public DNS record for the site and points it at CloudFront.
- **CloudFront** is the only public entry. HTTP redirects to HTTPS. Viewers do not talk to S3 or Lambda directly.
- **S3** stores the built static files. The bucket is private. CloudFront reads it with origin access control.
- **Lambda** runs the server-rendered routes. The function is not placed on a public subnet and does not get a public IPv4 address.

EC2 is not part of this plan. A public nano instance is listed only as a cost comparison below.

## IAM least privilege

Separate identities for deploy and for runtime. Neither is an administrator.

| Identity | May do | May not do |
| --- | --- | --- |
| Terraform apply role | Create and update only the buckets, distribution, function, DNS records, log resources, and IAM roles in this plan | Account-wide admin, IAM user creation, or changes outside these resources |
| Lambda execution role | Write its own CloudWatch log group; read the static bucket if a render needs an asset | Read other buckets, change infrastructure, or call unrelated AWS APIs |
| CI deploy role (later) | Assume the Terraform role through GitHub OIDC | Long-lived access keys stored in the repo or in GitHub secrets as IAM user keys |

Bucket policies name the CloudFront distribution, not `"Principal": "*"`. No inline `*` actions on the runtime role.

## Terraform state

State is remote, not on a laptop.

- One S3 bucket used only for Terraform state, separate from the site bucket.
- Versioning on, so a bad apply can be recovered from the previous state object.
- Encryption at rest (SSE-KMS or SSE-S3) and TLS in transit.
- Block all public access. No bucket policy that allows anonymous reads.
- Locking so two applies cannot write state at the same time. Use a DynamoDB lock table, or S3 native locking where the Terraform version supports it.
- The state bucket’s own changes go through the same least-privilege Terraform role.

The app has no secrets today. If a later change adds one, it stays out of plain state and out of git.

## Logging

- **CloudTrail** records account API calls, including Terraform applies. The trail writes to its own encrypted S3 bucket with log-file validation. The trail bucket is not the site bucket and not the state bucket.
- **CloudFront access logs** go to a dedicated logs bucket (standard logging). That bucket is private, encrypted, and not served by the distribution.
- **Lambda** logs go to CloudWatch Logs with a finite retention so a quiet site does not keep logs forever.
- S3 server access logs are optional. CloudFront logs plus CloudTrail cover the public edge and the control plane.

## Security practices

- Public traffic terminates at CloudFront over TLS 1.2 or newer.
- S3 site and log and state buckets stay private. Origin access control is the only reader of the site bucket.
- Runtime and deploy roles follow the least-privilege table above. No public IPv4 on the compute path.
- Security headers (HTTPS-only, a tight content security policy, `X-Content-Type-Options`) are set on the CloudFront response policy when this is built.
- Terraform state is versioned, encrypted, locked, and private.
- GitHub Actions already installs from the lockfile (`npm ci`) and runs lint, test, and build before a human would ship. A later deploy job should use OIDC instead of static AWS keys.
- This plan does not add a WAF. Add one only if traffic or abuse shows up; it is not required for the cost range below.

## Cost estimate

Single region, low traffic, the shape above: **about $0.50–$2 per month**.

The floor is the Route 53 hosted zone (about $0.50 per month). S3 storage, CloudFront requests, and Lambda invocations for a quiet personal site stay inside the rest of that range. Data transfer is the piece that moves the bill toward $2 if the site is busier than expected. These are list-price estimates, not a bill.

EC2 is not in the plan. For comparison, a public **EC2 nano** in us-west-2 is about **$8 per month**. The **public IPv4** address at **$3.65 per month** is the main driver of that instance cost. Skipping EC2 avoids that charge.

## What is not in the repo

No `.tf` files, no remote state, and no AWS account wiring. Implementing this means adding Terraform in a follow-up and applying it on purpose. Until then, deployment stays on the existing Vercel setup.
