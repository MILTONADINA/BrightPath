//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_enrollment_trend_response_dto.g.dart';

/// OwnerEnrollmentTrendResponseDto
///
/// Properties:
/// * [month]
/// * [count]
@BuiltValue()
abstract class OwnerEnrollmentTrendResponseDto
    implements
        Built<
          OwnerEnrollmentTrendResponseDto,
          OwnerEnrollmentTrendResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'month')
  String get month;

  @BuiltValueField(wireName: r'count')
  num get count;

  OwnerEnrollmentTrendResponseDto._();

  factory OwnerEnrollmentTrendResponseDto([
    void updates(OwnerEnrollmentTrendResponseDtoBuilder b),
  ]) = _$OwnerEnrollmentTrendResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerEnrollmentTrendResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerEnrollmentTrendResponseDto> get serializer =>
      _$OwnerEnrollmentTrendResponseDtoSerializer();
}

class _$OwnerEnrollmentTrendResponseDtoSerializer
    implements PrimitiveSerializer<OwnerEnrollmentTrendResponseDto> {
  @override
  final Iterable<Type> types = const [
    OwnerEnrollmentTrendResponseDto,
    _$OwnerEnrollmentTrendResponseDto,
  ];

  @override
  final String wireName = r'OwnerEnrollmentTrendResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerEnrollmentTrendResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'month';
    yield serializers.serialize(
      object.month,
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
    OwnerEnrollmentTrendResponseDto object, {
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
    required OwnerEnrollmentTrendResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'month':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.month = valueDes;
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
  OwnerEnrollmentTrendResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerEnrollmentTrendResponseDtoBuilder();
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
