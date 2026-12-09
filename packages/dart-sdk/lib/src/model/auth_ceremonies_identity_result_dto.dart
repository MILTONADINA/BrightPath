//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_identity_result_dto.g.dart';

/// AuthCeremoniesIdentityResultDto
///
/// Properties:
/// * [id]
/// * [status]
@BuiltValue()
abstract class AuthCeremoniesIdentityResultDto
    implements
        Built<
          AuthCeremoniesIdentityResultDto,
          AuthCeremoniesIdentityResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  AuthCeremoniesIdentityResultDtoStatusEnum get status;
  // enum statusEnum {  linked,  unlinked,  split_recorded,  };

  AuthCeremoniesIdentityResultDto._();

  factory AuthCeremoniesIdentityResultDto([
    void updates(AuthCeremoniesIdentityResultDtoBuilder b),
  ]) = _$AuthCeremoniesIdentityResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesIdentityResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesIdentityResultDto> get serializer =>
      _$AuthCeremoniesIdentityResultDtoSerializer();
}

class _$AuthCeremoniesIdentityResultDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesIdentityResultDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesIdentityResultDto,
    _$AuthCeremoniesIdentityResultDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesIdentityResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesIdentityResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AuthCeremoniesIdentityResultDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesIdentityResultDto object, {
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
    required AuthCeremoniesIdentityResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AuthCeremoniesIdentityResultDtoStatusEnum,
                    ),
                  )
                  as AuthCeremoniesIdentityResultDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesIdentityResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesIdentityResultDtoBuilder();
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

class AuthCeremoniesIdentityResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'linked')
  static const AuthCeremoniesIdentityResultDtoStatusEnum linked =
      _$authCeremoniesIdentityResultDtoStatusEnum_linked;
  @BuiltValueEnumConst(wireName: r'unlinked')
  static const AuthCeremoniesIdentityResultDtoStatusEnum unlinked =
      _$authCeremoniesIdentityResultDtoStatusEnum_unlinked;
  @BuiltValueEnumConst(wireName: r'split_recorded')
  static const AuthCeremoniesIdentityResultDtoStatusEnum splitRecorded =
      _$authCeremoniesIdentityResultDtoStatusEnum_splitRecorded;

  static Serializer<AuthCeremoniesIdentityResultDtoStatusEnum> get serializer =>
      _$authCeremoniesIdentityResultDtoStatusEnumSerializer;

  const AuthCeremoniesIdentityResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<AuthCeremoniesIdentityResultDtoStatusEnum> get values =>
      _$authCeremoniesIdentityResultDtoStatusEnumValues;
  static AuthCeremoniesIdentityResultDtoStatusEnum valueOf(String name) =>
      _$authCeremoniesIdentityResultDtoStatusEnumValueOf(name);
}
