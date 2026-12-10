import 'package:material_ui/material_ui.dart';

import '../../../../l10n/l10n_context.dart';
import '../../domain/mpesa_phone.dart';

class MpesaPhoneField extends StatelessWidget {
  const MpesaPhoneField({super.key, required this.controller});

  final TextEditingController controller;

  @override
  Widget build(BuildContext context) => TextFormField(
        controller: controller,
        keyboardType: TextInputType.phone,
        decoration: InputDecoration(
          labelText: context.l10n.mpesaPhoneNumber,
          hintText: '254712345678',
          prefixIcon: const Icon(Icons.phone),
          helperText: context.l10n.kenyaPhoneFormat,
        ),
        validator: (value) => normalizeKenyanMpesaPhone(value) == null
            ? context.l10n.invalidKenyaPhone
            : null,
      );
}
