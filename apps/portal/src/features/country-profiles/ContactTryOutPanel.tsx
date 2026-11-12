/**
 * ContactTryOutPanel: lets an administrator check a name, phone number and
 * address against the selected country profile with the shared inputs.
 * It only calls the read-only validate endpoints; nothing is saved.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { AddressLinesField, type AddressValue } from './AddressLinesField';
import { ContactPhoneField, type ContactPhoneValue } from './ContactPhoneField';
import { COPY } from './copy';
import { FullNameField, type FullNameValue } from './FullNameField';
import { RtlScope } from './RtlScope';
import type { CountryProfileVersion } from './types';

export function ContactTryOutPanel({ profile }: { profile: CountryProfileVersion }) {
  const [name, setName] = useState<FullNameValue>({ fullName: '', preferredName: '' });
  const [phone, setPhone] = useState<ContactPhoneValue>({ raw: '', canonical: null });
  const [address, setAddress] = useState<AddressValue>({ lines: [''], parts: {} });

  return (
    <Box component="section" aria-labelledby="contact-tryout-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="contact-tryout-heading" component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {COPY.tryOutTitle}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{COPY.tryOutHelp}</Typography>
      <RtlScope direction={profile.direction}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 560 }}>
          <FullNameField
            value={name}
            onChange={setName}
            required={false}
            idPrefix="tryout-name"
            maxLength={profile.name_rules?.max_length ?? undefined}
          />
          <ContactPhoneField
            id="tryout-phone"
            value={phone}
            onChange={setPhone}
            rules={profile.phone_rules}
          />
          <AddressLinesField
            idPrefix="tryout-address"
            value={address}
            onChange={setAddress}
            rules={profile.address_rules}
          />
        </Box>
      </RtlScope>
    </Box>
  );
}
