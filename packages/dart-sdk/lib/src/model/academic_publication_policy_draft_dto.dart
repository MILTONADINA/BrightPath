//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_policy_draft_dto.g.dart';

/// AcademicPublicationPolicyDraftDto
///
/// Properties:
/// * [moderationRequired]
/// * [appealEnabled]
/// * [appealWindowDays]
/// * [appealEvidenceMinimum]
/// * [bulkAttendanceEnabled]
/// * [bulkGradeDraftEnabled]
@BuiltValue()
abstract class AcademicPublicationPolicyDraftDto
    implements
        Built<
          AcademicPublicationPolicyDraftDto,
          AcademicPublicationPolicyDraftDtoBuilder
        > {
  @BuiltValueField(wireName: r'moderation_required')
  bool get moderationRequired;

  @BuiltValueField(wireName: r'appeal_enabled')
  bool get appealEnabled;

  @BuiltValueField(wireName: r'appeal_window_days')
  num? get appealWindowDays;

  @BuiltValueField(wireName: r'appeal_evidence_minimum')
  num? get appealEvidenceMinimum;

  @BuiltValueField(wireName: r'bulk_attendance_enabled')
  bool get bulkAttendanceEnabled;

  @BuiltValueField(wireName: r'bulk_grade_draft_enabled')
  bool get bulkGradeDraftEnabled;

  AcademicPublicationPolicyDraftDto._();

  factory AcademicPublicationPolicyDraftDto([
    void updates(AcademicPublicationPolicyDraftDtoBuilder b),
  ]) = _$AcademicPublicationPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationPolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationPolicyDraftDto> get serializer =>
      _$AcademicPublicationPolicyDraftDtoSerializer();
}

class _$AcademicPublicationPolicyDraftDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationPolicyDraftDto,
    _$AcademicPublicationPolicyDraftDto,
  ];

  @override
  final String wireName = r'AcademicPublicationPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'moderation_required';
    yield serializers.serialize(
      object.moderationRequired,
      specifiedType: const FullType(bool),
    );
    yield r'appeal_enabled';
    yield serializers.serialize(
      object.appealEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'appeal_window_days';
    yield object.appealWindowDays == null
        ? null
        : serializers.serialize(
            object.appealWindowDays,
            specifiedType: const FullType.nullable(num),
          );
    yield r'appeal_evidence_minimum';
    yield object.appealEvidenceMinimum == null
        ? null
        : serializers.serialize(
            object.appealEvidenceMinimum,
            specifiedType: const FullType.nullable(num),
          );
    yield r'bulk_attendance_enabled';
    yield serializers.serialize(
      object.bulkAttendanceEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'bulk_grade_draft_enabled';
    yield serializers.serialize(
      object.bulkGradeDraftEnabled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationPolicyDraftDto object, {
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
    required AcademicPublicationPolicyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'moderation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.moderationRequired = valueDes;
          break;
        case r'appeal_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.appealEnabled = valueDes;
          break;
        case r'appeal_window_days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.appealWindowDays = valueDes;
          break;
        case r'appeal_evidence_minimum':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.appealEvidenceMinimum = valueDes;
          break;
        case r'bulk_attendance_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.bulkAttendanceEnabled = valueDes;
          break;
        case r'bulk_grade_draft_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.bulkGradeDraftEnabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationPolicyDraftDtoBuilder();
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
