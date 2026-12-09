//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'self_data_export_dto.g.dart';

/// SelfDataExportDto
///
/// Properties:
/// * [format] - Export format (e.g. json, csv)
@BuiltValue()
abstract class SelfDataExportDto
    implements Built<SelfDataExportDto, SelfDataExportDtoBuilder> {
  /// Export format (e.g. json, csv)
  @BuiltValueField(wireName: r'format')
  String? get format;

  SelfDataExportDto._();

  factory SelfDataExportDto([void updates(SelfDataExportDtoBuilder b)]) =
      _$SelfDataExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SelfDataExportDtoBuilder b) => b..format = 'json';

  @BuiltValueSerializer(custom: true)
  static Serializer<SelfDataExportDto> get serializer =>
      _$SelfDataExportDtoSerializer();
}

class _$SelfDataExportDtoSerializer
    implements PrimitiveSerializer<SelfDataExportDto> {
  @override
  final Iterable<Type> types = const [SelfDataExportDto, _$SelfDataExportDto];

  @override
  final String wireName = r'SelfDataExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SelfDataExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.format != null) {
      yield r'format';
      yield serializers.serialize(
        object.format,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SelfDataExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SelfDataExportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.format = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SelfDataExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SelfDataExportDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
