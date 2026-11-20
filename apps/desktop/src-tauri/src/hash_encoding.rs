/// Encode digest bytes without depending on a digest container's formatting traits.
pub(crate) fn hex_lower(bytes: &[u8]) -> String {
    const DIGITS: &[u8; 16] = b"0123456789abcdef";
    bytes
        .iter()
        .flat_map(|byte| [DIGITS[(byte >> 4) as usize] as char, DIGITS[(byte & 15) as usize] as char])
        .collect()
}

#[cfg(test)]
mod tests {
    use super::hex_lower;
    use sha2::{Digest, Sha256};

    #[test]
    fn digest_encoding_preserves_canonical_sha256_and_leading_zeroes() {
        assert_eq!(hex_lower(&[0, 1, 15, 16, 127, 128, 255]), "00010f107f80ff");
        assert_eq!(hex_lower(&Sha256::digest(b"abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }
}
