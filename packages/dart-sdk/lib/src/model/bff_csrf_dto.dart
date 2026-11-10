//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_csrf_dto.g.dart';

/// BffCsrfDto
///
/// Properties:
/// * [csrfToken] - Session-bound CSRF value for unsafe requests (X-BP-CSRF).
@BuiltValue()
abstract class BffCsrfDto implements Built<BffCsrfDto, BffCsrfDtoBuilder> {
  /// Session-bound CSRF value for unsafe requests (X-BP-CSRF).
  @BuiltValueField(wireName: r'csrfToken')
  String get csrfToken;

  BffCsrfDto._();

  factory BffCsrfDto([void updates(BffCsrfDtoBuilder b)]) = _$BffCsrfDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffCsrfDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffCsrfDto> get serializer => _$BffCsrfDtoSerializer();
}

class _$BffCsrfDtoSerializer implements PrimitiveSerializer<BffCsrfDto> {
  @override
  final Iterable<Type> types = const [BffCsrfDto, _$BffCsrfDto];

  @override
  final String wireName = r'BffCsrfDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffCsrfDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'csrfToken';
    yield serializers.serialize(
      object.csrfToken,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffCsrfDto object, {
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
    required BffCsrfDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'csrfToken':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.csrfToken = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffCsrfDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffCsrfDtoBuilder();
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
