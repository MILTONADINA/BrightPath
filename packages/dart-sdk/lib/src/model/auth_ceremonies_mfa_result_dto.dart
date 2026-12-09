//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_mfa_result_dto.g.dart';

/// AuthCeremoniesMfaResultDto
///
/// Properties:
/// * [status]
/// * [reauthenticationRequired]
@BuiltValue()
abstract class AuthCeremoniesMfaResultDto
    implements
        Built<AuthCeremoniesMfaResultDto, AuthCeremoniesMfaResultDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  AuthCeremoniesMfaResultDtoStatusEnum get status;
  // enum statusEnum {  verified,  removed,  replaced,  };

  @BuiltValueField(wireName: r'reauthentication_required')
  bool get reauthenticationRequired;

  AuthCeremoniesMfaResultDto._();

  factory AuthCeremoniesMfaResultDto([
    void updates(AuthCeremoniesMfaResultDtoBuilder b),
  ]) = _$AuthCeremoniesMfaResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesMfaResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesMfaResultDto> get serializer =>
      _$AuthCeremoniesMfaResultDtoSerializer();
}

class _$AuthCeremoniesMfaResultDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesMfaResultDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesMfaResultDto,
    _$AuthCeremoniesMfaResultDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesMfaResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesMfaResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AuthCeremoniesMfaResultDtoStatusEnum),
    );
    yield r'reauthentication_required';
    yield serializers.serialize(
      object.reauthenticationRequired,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesMfaResultDto object, {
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
    required AuthCeremoniesMfaResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AuthCeremoniesMfaResultDtoStatusEnum,
                    ),
                  )
                  as AuthCeremoniesMfaResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'reauthentication_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reauthenticationRequired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesMfaResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesMfaResultDtoBuilder();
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

class AuthCeremoniesMfaResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'verified')
  static const AuthCeremoniesMfaResultDtoStatusEnum verified =
      _$authCeremoniesMfaResultDtoStatusEnum_verified;
  @BuiltValueEnumConst(wireName: r'removed')
  static const AuthCeremoniesMfaResultDtoStatusEnum removed =
      _$authCeremoniesMfaResultDtoStatusEnum_removed;
  @BuiltValueEnumConst(wireName: r'replaced')
  static const AuthCeremoniesMfaResultDtoStatusEnum replaced =
      _$authCeremoniesMfaResultDtoStatusEnum_replaced;

  static Serializer<AuthCeremoniesMfaResultDtoStatusEnum> get serializer =>
      _$authCeremoniesMfaResultDtoStatusEnumSerializer;

  const AuthCeremoniesMfaResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<AuthCeremoniesMfaResultDtoStatusEnum> get values =>
      _$authCeremoniesMfaResultDtoStatusEnumValues;
  static AuthCeremoniesMfaResultDtoStatusEnum valueOf(String name) =>
      _$authCeremoniesMfaResultDtoStatusEnumValueOf(name);
}
