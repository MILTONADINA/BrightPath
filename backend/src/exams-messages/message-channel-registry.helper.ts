import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface MessageChannelView {
  id: string;
  channel_type: 'sms' | 'whatsapp' | 'email';
  provider: string;
  is_active: boolean;
}

/** Build the safe tenant channel registry from canonical integration stores. */
export async function listConfiguredMessageChannels(
  prisma: PrismaService,
  userId: string,
): Promise<MessageChannelView[]> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new ForbiddenException('A tenant context is required');
  }
  const tenantId = profile.tenant_id;
  const [sms, whatsapp, email] = await Promise.all([
    prisma.sms_settings.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true, provider: true, is_active: true },
    }),
    prisma.whatsapp_settings.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true, provider: true, is_active: true },
    }),
    prisma.integration_settings.findFirst({
      where: { tenant_id: tenantId, integration_type: 'email' },
      select: { id: true, provider: true, is_active: true },
    }),
  ]);
  const channels: MessageChannelView[] = [];
  if (sms) {
    channels.push({
      id: sms.id,
      channel_type: 'sms',
      provider: sms.provider,
      is_active: sms.is_active ?? false,
    });
  }
  if (whatsapp) {
    channels.push({
      id: whatsapp.id,
      channel_type: 'whatsapp',
      provider: whatsapp.provider ?? 'meta',
      is_active: whatsapp.is_active ?? false,
    });
  }
  if (email) {
    channels.push({
      id: email.id,
      channel_type: 'email',
      provider: email.provider,
      is_active: email.is_active ?? false,
    });
  }
  return channels;
}
