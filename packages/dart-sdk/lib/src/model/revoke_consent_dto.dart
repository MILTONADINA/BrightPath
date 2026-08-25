//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'revoke_consent_dto.g.dart';

/// RevokeConsentDto
///
/// Properties:
/// * [type] - Consent type to revoke
@BuiltValue()
abstract class RevokeConsentDto
    implements Built<RevokeConsentDto, RevokeConsentDtoBuilder> {
  /// Consent type to revoke
  @BuiltValueField(wireName: r'type')
  String get type;

  RevokeConsentDto._();

  factory RevokeConsentDto([void updates(RevokeConsentDtoBuilder b)]) =
      _$RevokeConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RevokeConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RevokeConsentDto> get serializer =>
      _$RevokeConsentDtoSerializer();
}

class _$RevokeConsentDtoSerializer
    implements PrimitiveSerializer<RevokeConsentDto> {
  @override
  final Iterable<Type> types = const [RevokeConsentDto, _$RevokeConsentDto];

  @override
  final String wireName = r'RevokeConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RevokeConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RevokeConsentDto object, {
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
    required RevokeConsentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RevokeConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RevokeConsentDtoBuilder();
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
