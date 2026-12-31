//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'revoke_handover_authority_dto.g.dart';

/// RevokeHandoverAuthorityDto
///
/// Properties:
/// * [reason]
@BuiltValue()
abstract class RevokeHandoverAuthorityDto
    implements
        Built<RevokeHandoverAuthorityDto, RevokeHandoverAuthorityDtoBuilder> {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  RevokeHandoverAuthorityDto._();

  factory RevokeHandoverAuthorityDto(
          [void updates(RevokeHandoverAuthorityDtoBuilder b)]) =
      _$RevokeHandoverAuthorityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RevokeHandoverAuthorityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RevokeHandoverAuthorityDto> get serializer =>
      _$RevokeHandoverAuthorityDtoSerializer();
}

class _$RevokeHandoverAuthorityDtoSerializer
    implements PrimitiveSerializer<RevokeHandoverAuthorityDto> {
  @override
  final Iterable<Type> types = const [
    RevokeHandoverAuthorityDto,
    _$RevokeHandoverAuthorityDto
  ];

  @override
  final String wireName = r'RevokeHandoverAuthorityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RevokeHandoverAuthorityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RevokeHandoverAuthorityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RevokeHandoverAuthorityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RevokeHandoverAuthorityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RevokeHandoverAuthorityDtoBuilder();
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
