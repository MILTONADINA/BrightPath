//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_policy_template_dto.g.dart';

/// AcademicPublicationPolicyTemplateDto
///
/// Properties:
/// * [moderationRequired]
/// * [appealEnabled]
/// * [appealWindowDays]
/// * [appealEvidenceMinimum]
/// * [bulkAttendanceEnabled]
/// * [bulkGradeDraftEnabled]
/// * [template]
@BuiltValue()
abstract class AcademicPublicationPolicyTemplateDto
    implements
        Built<
          AcademicPublicationPolicyTemplateDto,
          AcademicPublicationPolicyTemplateDtoBuilder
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

  @BuiltValueField(wireName: r'template')
  bool get template;

  AcademicPublicationPolicyTemplateDto._();

  factory AcademicPublicationPolicyTemplateDto([
    void updates(AcademicPublicationPolicyTemplateDtoBuilder b),
  ]) = _$AcademicPublicationPolicyTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationPolicyTemplateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationPolicyTemplateDto> get serializer =>
      _$AcademicPublicationPolicyTemplateDtoSerializer();
}

class _$AcademicPublicationPolicyTemplateDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationPolicyTemplateDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationPolicyTemplateDto,
    _$AcademicPublicationPolicyTemplateDto,
  ];

  @override
  final String wireName = r'AcademicPublicationPolicyTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationPolicyTemplateDto object, {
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
    yield r'template';
    yield serializers.serialize(
      object.template,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationPolicyTemplateDto object, {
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
    required AcademicPublicationPolicyTemplateDtoBuilder result,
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
        case r'template':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.template = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationPolicyTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationPolicyTemplateDtoBuilder();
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
