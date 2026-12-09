//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'active_enrollment_count_response_dto.g.dart';

/// ActiveEnrollmentCountResponseDto
///
/// Properties:
/// * [count] - Enrolled (enrolled|active)
@BuiltValue()
abstract class ActiveEnrollmentCountResponseDto
    implements
        Built<
          ActiveEnrollmentCountResponseDto,
          ActiveEnrollmentCountResponseDtoBuilder
        > {
  /// Enrolled (enrolled|active)
  @BuiltValueField(wireName: r'count')
  int get count;

  ActiveEnrollmentCountResponseDto._();

  factory ActiveEnrollmentCountResponseDto([
    void updates(ActiveEnrollmentCountResponseDtoBuilder b),
  ]) = _$ActiveEnrollmentCountResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActiveEnrollmentCountResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActiveEnrollmentCountResponseDto> get serializer =>
      _$ActiveEnrollmentCountResponseDtoSerializer();
}

class _$ActiveEnrollmentCountResponseDtoSerializer
    implements PrimitiveSerializer<ActiveEnrollmentCountResponseDto> {
  @override
  final Iterable<Type> types = const [
    ActiveEnrollmentCountResponseDto,
    _$ActiveEnrollmentCountResponseDto,
  ];

  @override
  final String wireName = r'ActiveEnrollmentCountResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActiveEnrollmentCountResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActiveEnrollmentCountResponseDto object, {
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
    required ActiveEnrollmentCountResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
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
  ActiveEnrollmentCountResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActiveEnrollmentCountResponseDtoBuilder();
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
