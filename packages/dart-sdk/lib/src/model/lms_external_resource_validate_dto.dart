//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_external_resource_validate_dto.g.dart';

/// LmsExternalResourceValidateDto
///
/// Properties:
/// * [externalUrl]
@BuiltValue()
abstract class LmsExternalResourceValidateDto
    implements
        Built<
          LmsExternalResourceValidateDto,
          LmsExternalResourceValidateDtoBuilder
        > {
  @BuiltValueField(wireName: r'external_url')
  String get externalUrl;

  LmsExternalResourceValidateDto._();

  factory LmsExternalResourceValidateDto([
    void updates(LmsExternalResourceValidateDtoBuilder b),
  ]) = _$LmsExternalResourceValidateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsExternalResourceValidateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsExternalResourceValidateDto> get serializer =>
      _$LmsExternalResourceValidateDtoSerializer();
}

class _$LmsExternalResourceValidateDtoSerializer
    implements PrimitiveSerializer<LmsExternalResourceValidateDto> {
  @override
  final Iterable<Type> types = const [
    LmsExternalResourceValidateDto,
    _$LmsExternalResourceValidateDto,
  ];

  @override
  final String wireName = r'LmsExternalResourceValidateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsExternalResourceValidateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'external_url';
    yield serializers.serialize(
      object.externalUrl,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsExternalResourceValidateDto object, {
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
    required LmsExternalResourceValidateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'external_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.externalUrl = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsExternalResourceValidateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsExternalResourceValidateDtoBuilder();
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
