# Template Verification Mapping (uor-layer0-notary)

Project-owned gate mapping and anti-vacuity planted-defect register (`PD-01..PD-12`) for the unified Stage-0a Unicode 17.0.0 + Stage-0b STE1 + Blind Notary Layer-0 admission boundary.

## Planted Defects (`PD-01..PD-12`)

- **PD-01..PD-08**: Stage-0a Ranks 0..5, Stage-0a over Stage-0b precedence, tampered DSSE envelope rejection, and Noun/Verb POS overlap detection.
- **PD-09**: Bypass Stage-0b in `admitSurface` when profile is `Ste1StrictV1`.
- **PD-10**: Omit `lexicon_kappa` from `SurfaceEnvelopeV2` JCS canonical projection.
- **PD-11**: Allow surviving `Kept as-is:` marker under `Ste1StrictV1`.
- **PD-12**: Leak rejected lexeme string into Stage-0b refusal telemetry (`Redacted::Withheld` invariant).
