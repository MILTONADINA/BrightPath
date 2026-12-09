//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_mfa_replace_dto.g.dart';

/// AuthCeremoniesMfaReplaceDto
///
/// Properties:
/// * [factorId]
/// * [intentId]
/// * [replacementFactorId] - Already verified replacement factor
@BuiltValue()
abstract class AuthCeremoniesMfaReplaceDto
    implements
        Built<AuthCeremoniesMfaReplaceDto, AuthCeremoniesMfaReplaceDtoBuilder> {
  @BuiltValueField(wireName: r'factor_id')
  String get factorId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Already verified replacement factor
  @BuiltValueField(wireName: r'replacement_factor_id')
  String get replacementFactorId;

  AuthCeremoniesMfaReplaceDto._();

  factory AuthCeremoniesMfaReplaceDto([
    void updates(AuthCeremoniesMfaReplaceDtoBuilder b),
  ]) = _$AuthCeremoniesMfaReplaceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesMfaReplaceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesMfaReplaceDto> get serializer =>
      _$AuthCeremoniesMfaReplaceDtoSerializer();
}

class _$AuthCeremoniesMfaReplaceDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesMfaReplaceDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesMfaReplaceDto,
    _$AuthCeremoniesMfaReplaceDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesMfaReplaceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesMfaReplaceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor_id';
    yield serializers.serialize(
      object.factorId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'replacement_factor_id';
    yield serializers.serialize(
      object.replacementFactorId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesMfaReplaceDto object, {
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
    required AuthCeremoniesMfaReplaceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factorId = valueDes;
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
        case r'replacement_factor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.replacementFactorId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesMfaReplaceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesMfaReplaceDtoBuilder();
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
