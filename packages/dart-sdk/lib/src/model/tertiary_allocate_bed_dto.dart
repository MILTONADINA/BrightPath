//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_allocate_bed_dto.g.dart';

/// TertiaryAllocateBedDto
///
/// Properties:
/// * [roomId]
/// * [bedNumber] - Stored upper-cased
/// * [semesterId]
/// * [studentProgramEnrollmentId]
@BuiltValue()
abstract class TertiaryAllocateBedDto
    implements Built<TertiaryAllocateBedDto, TertiaryAllocateBedDtoBuilder> {
  @BuiltValueField(wireName: r'room_id')
  String get roomId;

  /// Stored upper-cased
  @BuiltValueField(wireName: r'bed_number')
  String get bedNumber;

  @BuiltValueField(wireName: r'semester_id')
  String get semesterId;

  @BuiltValueField(wireName: r'student_program_enrollment_id')
  String get studentProgramEnrollmentId;

  TertiaryAllocateBedDto._();

  factory TertiaryAllocateBedDto(
          [void updates(TertiaryAllocateBedDtoBuilder b)]) =
      _$TertiaryAllocateBedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAllocateBedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAllocateBedDto> get serializer =>
      _$TertiaryAllocateBedDtoSerializer();
}

class _$TertiaryAllocateBedDtoSerializer
    implements PrimitiveSerializer<TertiaryAllocateBedDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAllocateBedDto,
    _$TertiaryAllocateBedDto
  ];

  @override
  final String wireName = r'TertiaryAllocateBedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAllocateBedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'room_id';
    yield serializers.serialize(
      object.roomId,
      specifiedType: const FullType(String),
    );
    yield r'bed_number';
    yield serializers.serialize(
      object.bedNumber,
      specifiedType: const FullType(String),
    );
    yield r'semester_id';
    yield serializers.serialize(
      object.semesterId,
      specifiedType: const FullType(String),
    );
    yield r'student_program_enrollment_id';
    yield serializers.serialize(
      object.studentProgramEnrollmentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAllocateBedDto object, {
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
    required TertiaryAllocateBedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'room_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.roomId = valueDes;
          break;
        case r'bed_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.bedNumber = valueDes;
          break;
        case r'semester_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.semesterId = valueDes;
          break;
        case r'student_program_enrollment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentProgramEnrollmentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAllocateBedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAllocateBedDtoBuilder();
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
