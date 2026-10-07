//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_reauth_dto.g.dart';

/// BffReauthDto
///
/// Properties:
/// * [password]
@BuiltValue()
abstract class BffReauthDto
    implements Built<BffReauthDto, BffReauthDtoBuilder> {
  @BuiltValueField(wireName: r'password')
  String get password;

  BffReauthDto._();

  factory BffReauthDto([void updates(BffReauthDtoBuilder b)]) = _$BffReauthDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffReauthDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffReauthDto> get serializer => _$BffReauthDtoSerializer();
}

class _$BffReauthDtoSerializer implements PrimitiveSerializer<BffReauthDto> {
  @override
  final Iterable<Type> types = const [BffReauthDto, _$BffReauthDto];

  @override
  final String wireName = r'BffReauthDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffReauthDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'password';
    yield serializers.serialize(
      object.password,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffReauthDto object, {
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
    required BffReauthDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  BffReauthDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffReauthDtoBuilder();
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
