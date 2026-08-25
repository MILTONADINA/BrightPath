//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'promote_enrollments_dto.g.dart';

/// PromoteEnrollmentsDto
///
/// Properties:
/// * [fromClassSectionId] - Source class section ID
/// * [toClassSectionId] - Target class section ID
/// * [toGradeLevelId] - Target grade level ID
/// * [academicYearId] - Academic year ID
@BuiltValue()
abstract class PromoteEnrollmentsDto
    implements Built<PromoteEnrollmentsDto, PromoteEnrollmentsDtoBuilder> {
  /// Source class section ID
  @BuiltValueField(wireName: r'fromClassSectionId')
  String get fromClassSectionId;

  /// Target class section ID
  @BuiltValueField(wireName: r'toClassSectionId')
  String get toClassSectionId;

  /// Target grade level ID
  @BuiltValueField(wireName: r'toGradeLevelId')
  String get toGradeLevelId;

  /// Academic year ID
  @BuiltValueField(wireName: r'academicYearId')
  String get academicYearId;

  PromoteEnrollmentsDto._();

  factory PromoteEnrollmentsDto([
    void updates(PromoteEnrollmentsDtoBuilder b),
  ]) = _$PromoteEnrollmentsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PromoteEnrollmentsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PromoteEnrollmentsDto> get serializer =>
      _$PromoteEnrollmentsDtoSerializer();
}

class _$PromoteEnrollmentsDtoSerializer
    implements PrimitiveSerializer<PromoteEnrollmentsDto> {
  @override
  final Iterable<Type> types = const [
    PromoteEnrollmentsDto,
    _$PromoteEnrollmentsDto,
  ];

  @override
  final String wireName = r'PromoteEnrollmentsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PromoteEnrollmentsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fromClassSectionId';
    yield serializers.serialize(
      object.fromClassSectionId,
      specifiedType: const FullType(String),
    );
    yield r'toClassSectionId';
    yield serializers.serialize(
      object.toClassSectionId,
      specifiedType: const FullType(String),
    );
    yield r'toGradeLevelId';
    yield serializers.serialize(
      object.toGradeLevelId,
      specifiedType: const FullType(String),
    );
    yield r'academicYearId';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PromoteEnrollmentsDto object, {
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
    required PromoteEnrollmentsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fromClassSectionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromClassSectionId = valueDes;
          break;
        case r'toClassSectionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toClassSectionId = valueDes;
          break;
        case r'toGradeLevelId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toGradeLevelId = valueDes;
          break;
        case r'academicYearId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PromoteEnrollmentsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PromoteEnrollmentsDtoBuilder();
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
