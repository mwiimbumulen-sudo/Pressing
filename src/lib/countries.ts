// Countries offered in profiles and checkout. Africa first (core market), then the diaspora.
export const COUNTRIES: [code: string, name: string][] = [
  ["ZM", "Zambia"], ["ZW", "Zimbabwe"], ["MW", "Malawi"], ["BW", "Botswana"], ["NA", "Namibia"], ["MZ", "Mozambique"], ["AO", "Angola"],
  ["ZA", "South Africa"], ["CD", "DR Congo"], ["TZ", "Tanzania"], ["KE", "Kenya"], ["UG", "Uganda"], ["RW", "Rwanda"], ["ET", "Ethiopia"],
  ["NG", "Nigeria"], ["GH", "Ghana"], ["SN", "Senegal"], ["CI", "Côte d'Ivoire"], ["CM", "Cameroon"], ["EG", "Egypt"], ["MA", "Morocco"],
  ["GB", "United Kingdom"], ["US", "United States"], ["CA", "Canada"], ["DE", "Germany"], ["FR", "France"], ["NL", "Netherlands"],
  ["SE", "Sweden"], ["IE", "Ireland"], ["AU", "Australia"], ["BR", "Brazil"], ["JM", "Jamaica"], ["AE", "United Arab Emirates"],
];
export const countryName = (c?: string | null) => (c ? COUNTRIES.find(([k]) => k === c)?.[1] ?? c : "");
export const flag = (c?: string | null) =>
  c && /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map((ch) => 0x1f1a5 + ch.charCodeAt(0))) : "";
