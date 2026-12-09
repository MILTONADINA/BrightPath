//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_session_revoke_response_dto.g.dart';

/// PrincipalSessionRevokeResponseDto
///
/// Properties:
/// * [count] - Active sessions ended
@BuiltValue()
abstract class PrincipalSessionRevokeResponseDto
    implements
        Built<
          PrincipalSessionRevokeResponseDto,
          PrincipalSessionRevokeResponseDtoBuilder
        > {
  /// Active sessions ended
  @BuiltValueField(wireName: r'count')
  num get count;

  PrincipalSessionRevokeResponseDto._();

  factory PrincipalSessionRevokeResponseDto([
    void updates(PrincipalSessionRevokeResponseDtoBuilder b),
  ]) = _$PrincipalSessionRevokeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalSessionRevokeResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalSessionRevokeResponseDto> get serializer =>
      _$PrincipalSessionRevokeResponseDtoSerializer();
}

class _$PrincipalSessionRevokeResponseDtoSerializer
    implements PrimitiveSerializer<PrincipalSessionRevokeResponseDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalSessionRevokeResponseDto,
    _$PrincipalSessionRevokeResponseDto,
  ];

  @override
  final String wireName = r'PrincipalSessionRevokeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalSessionRevokeResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalSessionRevokeResponseDto object, {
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
    required PrincipalSessionRevokeResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalSessionRevokeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalSessionRevokeResponseDtoBuilder();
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
