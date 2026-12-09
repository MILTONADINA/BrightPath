//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_link_completed_dto.g.dart';

/// AuthCeremoniesLinkCompletedDto
///
/// Properties:
/// * [status]
/// * [reauthenticationRequired] - Every session was ended; sign in again
@BuiltValue()
abstract class AuthCeremoniesLinkCompletedDto
    implements
        Built<
          AuthCeremoniesLinkCompletedDto,
          AuthCeremoniesLinkCompletedDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  AuthCeremoniesLinkCompletedDtoStatusEnum get status;
  // enum statusEnum {  completed,  };

  /// Every session was ended; sign in again
  @BuiltValueField(wireName: r'reauthentication_required')
  bool get reauthenticationRequired;

  AuthCeremoniesLinkCompletedDto._();

  factory AuthCeremoniesLinkCompletedDto([
    void updates(AuthCeremoniesLinkCompletedDtoBuilder b),
  ]) = _$AuthCeremoniesLinkCompletedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesLinkCompletedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesLinkCompletedDto> get serializer =>
      _$AuthCeremoniesLinkCompletedDtoSerializer();
}

class _$AuthCeremoniesLinkCompletedDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesLinkCompletedDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesLinkCompletedDto,
    _$AuthCeremoniesLinkCompletedDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesLinkCompletedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesLinkCompletedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AuthCeremoniesLinkCompletedDtoStatusEnum),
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
    AuthCeremoniesLinkCompletedDto object, {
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
    required AuthCeremoniesLinkCompletedDtoBuilder result,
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
                      AuthCeremoniesLinkCompletedDtoStatusEnum,
                    ),
                  )
                  as AuthCeremoniesLinkCompletedDtoStatusEnum;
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
  AuthCeremoniesLinkCompletedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesLinkCompletedDtoBuilder();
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

class AuthCeremoniesLinkCompletedDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const AuthCeremoniesLinkCompletedDtoStatusEnum completed =
      _$authCeremoniesLinkCompletedDtoStatusEnum_completed;

  static Serializer<AuthCeremoniesLinkCompletedDtoStatusEnum> get serializer =>
      _$authCeremoniesLinkCompletedDtoStatusEnumSerializer;

  const AuthCeremoniesLinkCompletedDtoStatusEnum._(String name) : super(name);

  static BuiltSet<AuthCeremoniesLinkCompletedDtoStatusEnum> get values =>
      _$authCeremoniesLinkCompletedDtoStatusEnumValues;
  static AuthCeremoniesLinkCompletedDtoStatusEnum valueOf(String name) =>
      _$authCeremoniesLinkCompletedDtoStatusEnumValueOf(name);
}
