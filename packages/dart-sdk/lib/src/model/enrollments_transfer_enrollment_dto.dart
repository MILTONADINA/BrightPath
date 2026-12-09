//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollments_transfer_enrollment_dto.g.dart';

/// EnrollmentsTransferEnrollmentDto
///
/// Properties:
/// * [newClassSectionId] - Target class section identifier
/// * [newGradeLevelId] - Target grade level identifier
@BuiltValue()
abstract class EnrollmentsTransferEnrollmentDto
    implements
        Built<
          EnrollmentsTransferEnrollmentDto,
          EnrollmentsTransferEnrollmentDtoBuilder
        > {
  /// Target class section identifier
  @BuiltValueField(wireName: r'newClassSectionId')
  String get newClassSectionId;

  /// Target grade level identifier
  @BuiltValueField(wireName: r'newGradeLevelId')
  String? get newGradeLevelId;

  EnrollmentsTransferEnrollmentDto._();

  factory EnrollmentsTransferEnrollmentDto([
    void updates(EnrollmentsTransferEnrollmentDtoBuilder b),
  ]) = _$EnrollmentsTransferEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollmentsTransferEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollmentsTransferEnrollmentDto> get serializer =>
      _$EnrollmentsTransferEnrollmentDtoSerializer();
}

class _$EnrollmentsTransferEnrollmentDtoSerializer
    implements PrimitiveSerializer<EnrollmentsTransferEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    EnrollmentsTransferEnrollmentDto,
    _$EnrollmentsTransferEnrollmentDto,
  ];

  @override
  final String wireName = r'EnrollmentsTransferEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentsTransferEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'newClassSectionId';
    yield serializers.serialize(
      object.newClassSectionId,
      specifiedType: const FullType(String),
    );
    if (object.newGradeLevelId != null) {
      yield r'newGradeLevelId';
      yield serializers.serialize(
        object.newGradeLevelId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollmentsTransferEnrollmentDto object, {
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
    required EnrollmentsTransferEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'newClassSectionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newClassSectionId = valueDes;
          break;
        case r'newGradeLevelId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newGradeLevelId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollmentsTransferEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollmentsTransferEnrollmentDtoBuilder();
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
