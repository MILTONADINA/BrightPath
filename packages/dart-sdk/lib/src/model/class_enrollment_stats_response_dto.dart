//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_enrollment_stats_response_dto.g.dart';

/// ClassEnrollmentStatsResponseDto
///
/// Properties:
/// * [total]
/// * [active] - Enrolled (enrolled|active)
/// * [withdrawn]
/// * [pending]
/// * [capacity] - The section capacity; absent when the section is not found
@BuiltValue()
abstract class ClassEnrollmentStatsResponseDto
    implements
        Built<
          ClassEnrollmentStatsResponseDto,
          ClassEnrollmentStatsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'total')
  int get total;

  /// Enrolled (enrolled|active)
  @BuiltValueField(wireName: r'active')
  int get active;

  @BuiltValueField(wireName: r'withdrawn')
  int get withdrawn;

  @BuiltValueField(wireName: r'pending')
  int get pending;

  /// The section capacity; absent when the section is not found
  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  ClassEnrollmentStatsResponseDto._();

  factory ClassEnrollmentStatsResponseDto([
    void updates(ClassEnrollmentStatsResponseDtoBuilder b),
  ]) = _$ClassEnrollmentStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassEnrollmentStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassEnrollmentStatsResponseDto> get serializer =>
      _$ClassEnrollmentStatsResponseDtoSerializer();
}

class _$ClassEnrollmentStatsResponseDtoSerializer
    implements PrimitiveSerializer<ClassEnrollmentStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    ClassEnrollmentStatsResponseDto,
    _$ClassEnrollmentStatsResponseDto,
  ];

  @override
  final String wireName = r'ClassEnrollmentStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassEnrollmentStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(int),
    );
    yield r'active';
    yield serializers.serialize(
      object.active,
      specifiedType: const FullType(int),
    );
    yield r'withdrawn';
    yield serializers.serialize(
      object.withdrawn,
      specifiedType: const FullType(int),
    );
    yield r'pending';
    yield serializers.serialize(
      object.pending,
      specifiedType: const FullType(int),
    );
    if (object.capacity != null) {
      yield r'capacity';
      yield serializers.serialize(
        object.capacity,
        specifiedType: const FullType.nullable(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassEnrollmentStatsResponseDto object, {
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
    required ClassEnrollmentStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.total = valueDes;
          break;
        case r'active':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.active = valueDes;
          break;
        case r'withdrawn':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.withdrawn = valueDes;
          break;
        case r'pending':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.pending = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.capacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassEnrollmentStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassEnrollmentStatsResponseDtoBuilder();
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
