//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollment_stats_response_dto.g.dart';

/// EnrollmentStatsResponseDto
///
/// Properties:
/// * [total]
/// * [active] - Enrolled (enrolled|active)
/// * [withdrawn]
@BuiltValue()
abstract class EnrollmentStatsResponseDto
    implements
        Built<EnrollmentStatsResponseDto, EnrollmentStatsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  int get total;

  /// Enrolled (enrolled|active)
  @BuiltValueField(wireName: r'active')
  int get active;

  @BuiltValueField(wireName: r'withdrawn')
  int get withdrawn;

  EnrollmentStatsResponseDto._();

  factory EnrollmentStatsResponseDto(
          [void updates(EnrollmentStatsResponseDtoBuilder b)]) =
      _$EnrollmentStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollmentStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollmentStatsResponseDto> get serializer =>
      _$EnrollmentStatsResponseDtoSerializer();
}

class _$EnrollmentStatsResponseDtoSerializer
    implements PrimitiveSerializer<EnrollmentStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    EnrollmentStatsResponseDto,
    _$EnrollmentStatsResponseDto
  ];

  @override
  final String wireName = r'EnrollmentStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentStatsResponseDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollmentStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EnrollmentStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.total = valueDes;
          break;
        case r'active':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.active = valueDes;
          break;
        case r'withdrawn':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.withdrawn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollmentStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollmentStatsResponseDtoBuilder();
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
