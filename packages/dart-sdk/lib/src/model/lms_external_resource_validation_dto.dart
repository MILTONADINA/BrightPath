//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_external_resource_validation_dto.g.dart';

/// LmsExternalResourceValidationDto
///
/// Properties:
/// * [accepted]
/// * [reason]
/// * [normalizedUrl]
@BuiltValue()
abstract class LmsExternalResourceValidationDto
    implements
        Built<
          LmsExternalResourceValidationDto,
          LmsExternalResourceValidationDtoBuilder
        > {
  @BuiltValueField(wireName: r'accepted')
  bool get accepted;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'normalized_url')
  String? get normalizedUrl;

  LmsExternalResourceValidationDto._();

  factory LmsExternalResourceValidationDto([
    void updates(LmsExternalResourceValidationDtoBuilder b),
  ]) = _$LmsExternalResourceValidationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsExternalResourceValidationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsExternalResourceValidationDto> get serializer =>
      _$LmsExternalResourceValidationDtoSerializer();
}

class _$LmsExternalResourceValidationDtoSerializer
    implements PrimitiveSerializer<LmsExternalResourceValidationDto> {
  @override
  final Iterable<Type> types = const [
    LmsExternalResourceValidationDto,
    _$LmsExternalResourceValidationDto,
  ];

  @override
  final String wireName = r'LmsExternalResourceValidationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsExternalResourceValidationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'accepted';
    yield serializers.serialize(
      object.accepted,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'normalized_url';
    yield object.normalizedUrl == null
        ? null
        : serializers.serialize(
            object.normalizedUrl,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsExternalResourceValidationDto object, {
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
    required LmsExternalResourceValidationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'accepted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.accepted = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'normalized_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.normalizedUrl = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsExternalResourceValidationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsExternalResourceValidationDtoBuilder();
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
