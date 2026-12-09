//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_o_auth_callback_dto.g.dart';

/// AuthCeremoniesOAuthCallbackDto
///
/// Properties:
/// * [state]
/// * [code]
/// * [intentId]
@BuiltValue()
abstract class AuthCeremoniesOAuthCallbackDto
    implements
        Built<
          AuthCeremoniesOAuthCallbackDto,
          AuthCeremoniesOAuthCallbackDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AuthCeremoniesOAuthCallbackDto._();

  factory AuthCeremoniesOAuthCallbackDto([
    void updates(AuthCeremoniesOAuthCallbackDtoBuilder b),
  ]) = _$AuthCeremoniesOAuthCallbackDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesOAuthCallbackDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesOAuthCallbackDto> get serializer =>
      _$AuthCeremoniesOAuthCallbackDtoSerializer();
}

class _$AuthCeremoniesOAuthCallbackDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesOAuthCallbackDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesOAuthCallbackDto,
    _$AuthCeremoniesOAuthCallbackDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesOAuthCallbackDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesOAuthCallbackDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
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
    AuthCeremoniesOAuthCallbackDto object, {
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
    required AuthCeremoniesOAuthCallbackDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
  AuthCeremoniesOAuthCallbackDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesOAuthCallbackDtoBuilder();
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
