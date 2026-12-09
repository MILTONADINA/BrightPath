//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'invite_principal_dto.g.dart';

/// InvitePrincipalDto
///
/// Properties:
/// * [email] - Email address of the principal to invite
/// * [name] - Full name of the principal to invite
@BuiltValue()
abstract class InvitePrincipalDto
    implements Built<InvitePrincipalDto, InvitePrincipalDtoBuilder> {
  /// Email address of the principal to invite
  @BuiltValueField(wireName: r'email')
  String get email;

  /// Full name of the principal to invite
  @BuiltValueField(wireName: r'name')
  String get name;

  InvitePrincipalDto._();

  factory InvitePrincipalDto([void updates(InvitePrincipalDtoBuilder b)]) =
      _$InvitePrincipalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InvitePrincipalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InvitePrincipalDto> get serializer =>
      _$InvitePrincipalDtoSerializer();
}

class _$InvitePrincipalDtoSerializer
    implements PrimitiveSerializer<InvitePrincipalDto> {
  @override
  final Iterable<Type> types = const [InvitePrincipalDto, _$InvitePrincipalDto];

  @override
  final String wireName = r'InvitePrincipalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InvitePrincipalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InvitePrincipalDto object, {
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
    required InvitePrincipalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InvitePrincipalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InvitePrincipalDtoBuilder();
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
