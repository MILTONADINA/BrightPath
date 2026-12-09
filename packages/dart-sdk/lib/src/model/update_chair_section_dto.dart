//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_chair_section_dto.g.dart';

/// UpdateChairSectionDto
///
/// Properties:
/// * [instructorId] - Instructor user ID
/// * [maxEnrollment] - Maximum enrollment
/// * [status] - Section status
@BuiltValue()
abstract class UpdateChairSectionDto
    implements Built<UpdateChairSectionDto, UpdateChairSectionDtoBuilder> {
  /// Instructor user ID
  @BuiltValueField(wireName: r'instructor_id')
  String? get instructorId;

  /// Maximum enrollment
  @BuiltValueField(wireName: r'maxEnrollment')
  num? get maxEnrollment;

  /// Section status
  @BuiltValueField(wireName: r'status')
  String? get status;

  UpdateChairSectionDto._();

  factory UpdateChairSectionDto([
    void updates(UpdateChairSectionDtoBuilder b),
  ]) = _$UpdateChairSectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateChairSectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateChairSectionDto> get serializer =>
      _$UpdateChairSectionDtoSerializer();
}

class _$UpdateChairSectionDtoSerializer
    implements PrimitiveSerializer<UpdateChairSectionDto> {
  @override
  final Iterable<Type> types = const [
    UpdateChairSectionDto,
    _$UpdateChairSectionDto,
  ];

  @override
  final String wireName = r'UpdateChairSectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateChairSectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.instructorId != null) {
      yield r'instructor_id';
      yield serializers.serialize(
        object.instructorId,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxEnrollment != null) {
      yield r'maxEnrollment';
      yield serializers.serialize(
        object.maxEnrollment,
        specifiedType: const FullType(num),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateChairSectionDto object, {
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
    required UpdateChairSectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'instructor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.instructorId = valueDes;
          break;
        case r'maxEnrollment':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxEnrollment = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateChairSectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateChairSectionDtoBuilder();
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
