//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'set_username_dto.g.dart';

/// SetUsernameDto
///
/// Properties:
/// * [userId] - User ID to set username for (defaults to current user)
/// * [username] - Username to set
@BuiltValue()
abstract class SetUsernameDto
    implements Built<SetUsernameDto, SetUsernameDtoBuilder> {
  /// User ID to set username for (defaults to current user)
  @BuiltValueField(wireName: r'userId')
  String? get userId;

  /// Username to set
  @BuiltValueField(wireName: r'username')
  String get username;

  SetUsernameDto._();

  factory SetUsernameDto([void updates(SetUsernameDtoBuilder b)]) =
      _$SetUsernameDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetUsernameDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetUsernameDto> get serializer =>
      _$SetUsernameDtoSerializer();
}

class _$SetUsernameDtoSerializer
    implements PrimitiveSerializer<SetUsernameDto> {
  @override
  final Iterable<Type> types = const [SetUsernameDto, _$SetUsernameDto];

  @override
  final String wireName = r'SetUsernameDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetUsernameDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.userId != null) {
      yield r'userId';
      yield serializers.serialize(
        object.userId,
        specifiedType: const FullType(String),
      );
    }
    yield r'username';
    yield serializers.serialize(
      object.username,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SetUsernameDto object, {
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
    required SetUsernameDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'username':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.username = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SetUsernameDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetUsernameDtoBuilder();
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
