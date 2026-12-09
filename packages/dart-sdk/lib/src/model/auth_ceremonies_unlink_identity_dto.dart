//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_unlink_identity_dto.g.dart';

/// AuthCeremoniesUnlinkIdentityDto
///
/// Properties:
/// * [linkId]
/// * [intentId]
@BuiltValue()
abstract class AuthCeremoniesUnlinkIdentityDto
    implements
        Built<
          AuthCeremoniesUnlinkIdentityDto,
          AuthCeremoniesUnlinkIdentityDtoBuilder
        > {
  @BuiltValueField(wireName: r'link_id')
  String get linkId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AuthCeremoniesUnlinkIdentityDto._();

  factory AuthCeremoniesUnlinkIdentityDto([
    void updates(AuthCeremoniesUnlinkIdentityDtoBuilder b),
  ]) = _$AuthCeremoniesUnlinkIdentityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesUnlinkIdentityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesUnlinkIdentityDto> get serializer =>
      _$AuthCeremoniesUnlinkIdentityDtoSerializer();
}

class _$AuthCeremoniesUnlinkIdentityDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesUnlinkIdentityDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesUnlinkIdentityDto,
    _$AuthCeremoniesUnlinkIdentityDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesUnlinkIdentityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesUnlinkIdentityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'link_id';
    yield serializers.serialize(
      object.linkId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesUnlinkIdentityDto object, {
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
    required AuthCeremoniesUnlinkIdentityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'link_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.linkId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesUnlinkIdentityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesUnlinkIdentityDtoBuilder();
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
