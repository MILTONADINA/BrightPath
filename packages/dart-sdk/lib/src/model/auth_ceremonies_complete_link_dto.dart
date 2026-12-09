//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_complete_link_dto.g.dart';

/// AuthCeremoniesCompleteLinkDto
///
/// Properties:
/// * [token] - Single-use link token from the mailbox
/// * [newPassword]
/// * [intentId] - Stable client intent id; a lost response is replayed with it
@BuiltValue()
abstract class AuthCeremoniesCompleteLinkDto
    implements
        Built<
          AuthCeremoniesCompleteLinkDto,
          AuthCeremoniesCompleteLinkDtoBuilder
        > {
  /// Single-use link token from the mailbox
  @BuiltValueField(wireName: r'token')
  String get token;

  @BuiltValueField(wireName: r'new_password')
  String get newPassword;

  /// Stable client intent id; a lost response is replayed with it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AuthCeremoniesCompleteLinkDto._();

  factory AuthCeremoniesCompleteLinkDto([
    void updates(AuthCeremoniesCompleteLinkDtoBuilder b),
  ]) = _$AuthCeremoniesCompleteLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesCompleteLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesCompleteLinkDto> get serializer =>
      _$AuthCeremoniesCompleteLinkDtoSerializer();
}

class _$AuthCeremoniesCompleteLinkDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesCompleteLinkDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesCompleteLinkDto,
    _$AuthCeremoniesCompleteLinkDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesCompleteLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesCompleteLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'token';
    yield serializers.serialize(
      object.token,
      specifiedType: const FullType(String),
    );
    yield r'new_password';
    yield serializers.serialize(
      object.newPassword,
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
    AuthCeremoniesCompleteLinkDto object, {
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
    required AuthCeremoniesCompleteLinkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.token = valueDes;
          break;
        case r'new_password':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newPassword = valueDes;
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
  AuthCeremoniesCompleteLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesCompleteLinkDtoBuilder();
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
