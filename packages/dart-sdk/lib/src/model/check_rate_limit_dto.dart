//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_rate_limit_dto.g.dart';

/// CheckRateLimitDto
///
/// Properties:
/// * [operation] - Operation to check
/// * [count] - Number of operations to check against limit
@BuiltValue()
abstract class CheckRateLimitDto
    implements Built<CheckRateLimitDto, CheckRateLimitDtoBuilder> {
  /// Operation to check
  @BuiltValueField(wireName: r'operation')
  String get operation;

  /// Number of operations to check against limit
  @BuiltValueField(wireName: r'count')
  num get count;

  CheckRateLimitDto._();

  factory CheckRateLimitDto([void updates(CheckRateLimitDtoBuilder b)]) =
      _$CheckRateLimitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckRateLimitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckRateLimitDto> get serializer =>
      _$CheckRateLimitDtoSerializer();
}

class _$CheckRateLimitDtoSerializer
    implements PrimitiveSerializer<CheckRateLimitDto> {
  @override
  final Iterable<Type> types = const [CheckRateLimitDto, _$CheckRateLimitDto];

  @override
  final String wireName = r'CheckRateLimitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckRateLimitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckRateLimitDto object, {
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
    required CheckRateLimitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckRateLimitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckRateLimitDtoBuilder();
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
