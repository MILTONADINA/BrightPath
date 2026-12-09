//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_stats_response_dto.g.dart';

/// StudentStatsResponseDto
///
/// Properties:
/// * [total]
/// * [active]
/// * [suspended]
/// * [newThisMonth] - Created since the start of the tenant-local month
/// * [inactive] - total - active - suspended
@BuiltValue()
abstract class StudentStatsResponseDto
    implements Built<StudentStatsResponseDto, StudentStatsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  int get total;

  @BuiltValueField(wireName: r'active')
  int get active;

  @BuiltValueField(wireName: r'suspended')
  int get suspended;

  /// Created since the start of the tenant-local month
  @BuiltValueField(wireName: r'newThisMonth')
  int get newThisMonth;

  /// total - active - suspended
  @BuiltValueField(wireName: r'inactive')
  int get inactive;

  StudentStatsResponseDto._();

  factory StudentStatsResponseDto(
          [void updates(StudentStatsResponseDtoBuilder b)]) =
      _$StudentStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentStatsResponseDto> get serializer =>
      _$StudentStatsResponseDtoSerializer();
}

class _$StudentStatsResponseDtoSerializer
    implements PrimitiveSerializer<StudentStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentStatsResponseDto,
    _$StudentStatsResponseDto
  ];

  @override
  final String wireName = r'StudentStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentStatsResponseDto object, {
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
    yield r'suspended';
    yield serializers.serialize(
      object.suspended,
      specifiedType: const FullType(int),
    );
    yield r'newThisMonth';
    yield serializers.serialize(
      object.newThisMonth,
      specifiedType: const FullType(int),
    );
    yield r'inactive';
    yield serializers.serialize(
      object.inactive,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentStatsResponseDto object, {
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
    required StudentStatsResponseDtoBuilder result,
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
        case r'suspended':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.suspended = valueDes;
          break;
        case r'newThisMonth':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.newThisMonth = valueDes;
          break;
        case r'inactive':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.inactive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentStatsResponseDtoBuilder();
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
