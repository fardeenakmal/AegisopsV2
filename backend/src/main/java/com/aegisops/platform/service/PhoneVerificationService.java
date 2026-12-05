package com.aegisops.platform.service;

import com.google.i18n.phonenumbers.NumberParseException;
import com.google.i18n.phonenumbers.PhoneNumberUtil;
import com.google.i18n.phonenumbers.Phonenumber;
import org.springframework.stereotype.Service;

import java.util.Locale;

@Service
public class PhoneVerificationService {

    private final PhoneNumberUtil phoneUtil = PhoneNumberUtil.getInstance();

    public record PhoneVerificationResult(
            boolean valid,
            String normalizedE164,
            String regionCode,
            String lineType,
            String formattedInternational,
            String message
    ) {}

    public PhoneVerificationResult verify(String rawPhone, String defaultRegion) {
        String cleanPhone = rawPhone != null ? rawPhone.trim() : "";
        if (cleanPhone.isEmpty()) {
            return new PhoneVerificationResult(
                    false, "", "", "", "",
                    "Phone number is required."
            );
        }

        String region = (defaultRegion != null && !defaultRegion.isBlank())
                ? defaultRegion.trim().toUpperCase(Locale.ROOT)
                : "IN";

        try {
            Phonenumber.PhoneNumber parsed = phoneUtil.parse(cleanPhone, region);
            if (!phoneUtil.isValidNumber(parsed)) {
                return new PhoneVerificationResult(
                        false, "", region, "INVALID", "",
                        "Enter a valid Indian (+91 10-digit) or international phone number."
                );
            }

            String resolvedRegion = phoneUtil.getRegionCodeForNumber(parsed);
            PhoneNumberUtil.PhoneNumberType type = phoneUtil.getNumberType(parsed);
            String e164 = phoneUtil.format(parsed, PhoneNumberUtil.PhoneNumberFormat.E164);
            String international = phoneUtil.format(parsed, PhoneNumberUtil.PhoneNumberFormat.INTERNATIONAL);

            return new PhoneVerificationResult(
                    true,
                    e164,
                    resolvedRegion != null ? resolvedRegion : region,
                    type.name(),
                    international,
                    "Verified " + (resolvedRegion != null ? resolvedRegion : region) + " number (" + international + ")."
            );
        } catch (NumberParseException ex) {
            return new PhoneVerificationResult(
                    false, "", region, "INVALID", "",
                    "Unable to parse phone number. Include country code or 10-digit Indian mobile number."
            );
        }
    }
}
