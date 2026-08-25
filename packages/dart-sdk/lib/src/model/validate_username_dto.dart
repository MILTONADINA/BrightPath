//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'validate_username_dto.g.dart';

/// ValidateUsernameDto
///
/// Properties:
/// * [username] - Username to validate
/// * [tenantId] - Legacy client field; availability is scoped by the signed tenant context
@BuiltValue()
abstract class ValidateUsernameDto
    implements Built<ValidateUsernameDto, ValidateUsernameDtoBuilder> {
  /// Username to validate
  @BuiltValueField(wireName: r'username')
  String get username;

  /// Legacy client field; availability is scoped by the signed tenant context
  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  ValidateUsernameDto._();

  factory ValidateUsernameDto([void updates(ValidateUsernameDtoBuilder b)]) =
      _$ValidateUsernameDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ValidateUsernameDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ValidateUsernameDto> get serializer =>
      _$ValidateUsernameDtoSerializer();
}

class _$ValidateUsernameDtoSerializer
    implements PrimitiveSerializer<ValidateUsernameDto> {
  @override
  final Iterable<Type> types = const [
    ValidateUsernameDto,
    _$ValidateUsernameDto,
  ];

  @override
  final String wireName = r'ValidateUsernameDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ValidateUsernameDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'username';
    yield serializers.serialize(
      object.username,
      specifiedType: const FullType(String),
    );
    if (object.tenantId != null) {
      yield r'tenantId';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ValidateUsernameDto object, {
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
    required ValidateUsernameDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'username':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.username = valueDes;
          break;
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ValidateUsernameDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ValidateUsernameDtoBuilder();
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
