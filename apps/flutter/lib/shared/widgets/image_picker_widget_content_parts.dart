import 'dart:io';
import 'package:material_ui/material_ui.dart';
import 'image_picker_widget_parts.dart';

class UploadingStack extends StatelessWidget {
  final ThemeData theme;
  final File file;
  final double size;
  final double fraction;

  const UploadingStack({
    super.key,
    required this.theme,
    required this.file,
    required this.size,
    required this.fraction,
  });

  @override
  Widget build(BuildContext context) {
    return Stack(
      alignment: Alignment.center,
      children: [
        Thumbnail(file: file, size: size),
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: Colors.black38,
            borderRadius: BorderRadius.circular(8),
          ),
        ),
        SizedBox(
          width: size * 0.5,
          height: size * 0.5,
          child: CircularProgressIndicator(
            value: fraction > 0 ? fraction : null,
            strokeWidth: 3,
            color: theme.colorScheme.onPrimary,
          ),
        ),
        Positioned(
          bottom: 4,
          child: Text(
            '${(fraction * 100).round()}%',
            style: theme.textTheme.labelSmall?.copyWith(
              color: Colors.white,
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
      ],
    );
  }
}

class DoneStack extends StatelessWidget {
  final ThemeData theme;
  final File file;
  final double size;

  const DoneStack({
    super.key,
    required this.theme,
    required this.file,
    required this.size,
  });

  @override
  Widget build(BuildContext context) {
    return Stack(
      alignment: Alignment.topRight,
      children: [
        Thumbnail(file: file, size: size),
        Container(
          margin: const EdgeInsets.all(2),
          padding: const EdgeInsets.all(2),
          decoration: BoxDecoration(
            color: theme.colorScheme.primary,
            shape: BoxShape.circle,
          ),
          child: Icon(
            Icons.check,
            size: 12,
            color: theme.colorScheme.onPrimary,
          ),
        ),
      ],
    );
  }
}

class ErrorBox extends StatelessWidget {
  final ThemeData theme;

  const ErrorBox({super.key, required this.theme});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.errorContainer,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: theme.colorScheme.error, width: 1.5),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.error_outline, color: theme.colorScheme.error, size: 24),
          const SizedBox(height: 2),
          Text(
            'Retry',
            style: theme.textTheme.labelSmall?.copyWith(
              color: theme.colorScheme.error,
            ),
          ),
        ],
      ),
    );
  }
}

class IdleBox extends StatelessWidget {
  final ThemeData theme;
  final double size;
  final bool isPicking;

  const IdleBox({
    super.key,
    required this.theme,
    required this.size,
    required this.isPicking,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: theme.colorScheme.outlineVariant,
          width: 1.5,
        ),
      ),
      child: isPicking
          ? Center(
              child: SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: theme.colorScheme.primary,
                ),
              ),
            )
          : Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  Icons.add_photo_alternate_outlined,
                  color: theme.colorScheme.onSurfaceVariant,
                  size: size * 0.38,
                ),
                const SizedBox(height: 2),
                Text(
                  'Photo',
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
    );
  }
}
