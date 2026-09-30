//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_password_login_dto.g.dart';

/// BffPasswordLoginDto
///
/// Properties:
/// * [email]
/// * [password]
@BuiltValue()
abstract class BffPasswordLoginDto
    implements Built<BffPasswordLoginDto, BffPasswordLoginDtoBuilder> {
  @BuiltValueField(wireName: r'email')
  String get email;

  @BuiltValueField(wireName: r'password')
  String get password;

  BffPasswordLoginDto._();

  factory BffPasswordLoginDto([void updates(BffPasswordLoginDtoBuilder b)]) =
      _$BffPasswordLoginDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffPasswordLoginDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffPasswordLoginDto> get serializer =>
      _$BffPasswordLoginDtoSerializer();
}

class _$BffPasswordLoginDtoSerializer
    implements PrimitiveSerializer<BffPasswordLoginDto> {
  @override
  final Iterable<Type> types = const [
    BffPasswordLoginDto,
    _$BffPasswordLoginDto,
  ];

  @override
  final String wireName = r'BffPasswordLoginDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffPasswordLoginDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    yield r'password';
    yield serializers.serialize(
      object.password,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffPasswordLoginDto object, {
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
    required BffPasswordLoginDtoBuilder result,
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
        case r'password':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.password = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffPasswordLoginDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffPasswordLoginDtoBuilder();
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
