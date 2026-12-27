// Heuristics for labelled identifiers in text. These cannot anonymise audio or free prose.
export function maskOwnerDetails(text: string): string {
	return text
		// Lowercase speech recognition needs a second cue before treating words as names.
		.replace(/(\b(?:owner|client)(?:'s name)?(?:\s+is\s+|\s*:\s*))(?:mrs?\.?\s+|ms\.?\s+)?[\p{L}’'-]+(?:[ \t]+[\p{L}’'-]+){0,3}?(?=[,; ]+(?:phone|mobile|email|address|contact number)\b|[,; ]+\[PHONE\])/giu, '$1[CLIENT_NAME]')
		.replace(/(\b(?:[Oo]wner|[Cc]lient)(?:'s name)?(?:\s+is\s+|\s*:\s*))(?:Mrs?\.?\s+|Ms\.?\s+)?[A-Z][\p{L}’'-]+(?:[ \t]+[A-Z][\p{L}’'-]+){1,3}(?=\s*[,.;\n]|$)/gu, '$1[CLIENT_NAME]')
		.replace(/\[ADDRESS\][, \t]+(?:[\p{L}’'-]+[, \t]+){1,4}(?=(?:QLD|NSW|VIC|SA|WA|ACT|NT|TAS)\b[, \t]+\[POSTCODE\])/giu, '[ADDRESS] ');
}
