//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify2fa_dto.g.dart';

/// Verify2faDto
///
/// Properties:
/// * [code] - TOTP code from the authenticator app, or a backup code
@BuiltValue()
abstract class Verify2faDto
    implements Built<Verify2faDto, Verify2faDtoBuilder> {
  /// TOTP code from the authenticator app, or a backup code
  @BuiltValueField(wireName: r'code')
  String get code;

  Verify2faDto._();

  factory Verify2faDto([void updates(Verify2faDtoBuilder b)]) = _$Verify2faDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Verify2faDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Verify2faDto> get serializer => _$Verify2faDtoSerializer();
}

class _$Verify2faDtoSerializer implements PrimitiveSerializer<Verify2faDto> {
  @override
  final Iterable<Type> types = const [Verify2faDto, _$Verify2faDto];

  @override
  final String wireName = r'Verify2faDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Verify2faDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Verify2faDto object, {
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
    required Verify2faDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Verify2faDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Verify2faDtoBuilder();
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
