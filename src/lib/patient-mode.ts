// Patient mode = a locked, extra-simple screen for the person practicing.
// It's remembered with a cookie on that device (e.g. the patient's iPad). While the cookie is "on",
// src/proxy.ts sends every visit to /practice, so the patient can't wander into the family settings.
// Leaving Patient mode needs a 3-second press (and the family PIN, if one is set).
//
// This is a "child lock" for a calm experience, not a security boundary: the family's data is
// protected by login + row-level security.
export const PATIENT_MODE_COOKIE = "familiar_patient_mode";
