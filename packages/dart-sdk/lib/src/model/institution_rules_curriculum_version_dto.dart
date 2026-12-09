//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_rules_duration_dto.dart';
import 'package:brightpath_api/src/model/institution_rules_grading_dto.dart';
import 'package:brightpath_api/src/model/institution_rules_attachment_dto.dart';
import 'package:brightpath_api/src/model/institution_rules_credit_dto.dart';
import 'package:brightpath_api/src/model/institution_rules_practical_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_curriculum_version_dto.g.dart';

/// InstitutionRulesCurriculumVersionDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [baseVersionNo] - The latest version number the caller saw (0 for the first version). A stale value answers 409.
/// * [sourceDocumentRef] - Reference to the reviewed source document this version transcribes.
/// * [duration]
/// * [credit]
/// * [grading]
/// * [practical]
/// * [attachment]
@BuiltValue()
abstract class InstitutionRulesCurriculumVersionDto
    implements
        Built<
          InstitutionRulesCurriculumVersionDto,
          InstitutionRulesCurriculumVersionDtoBuilder
        > {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The latest version number the caller saw (0 for the first version). A stale value answers 409.
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  /// Reference to the reviewed source document this version transcribes.
  @BuiltValueField(wireName: r'source_document_ref')
  String get sourceDocumentRef;

  @BuiltValueField(wireName: r'duration')
  InstitutionRulesDurationDto? get duration;

  @BuiltValueField(wireName: r'credit')
  InstitutionRulesCreditDto? get credit;

  @BuiltValueField(wireName: r'grading')
  InstitutionRulesGradingDto? get grading;

  @BuiltValueField(wireName: r'practical')
  InstitutionRulesPracticalDto? get practical;

  @BuiltValueField(wireName: r'attachment')
  InstitutionRulesAttachmentDto? get attachment;

  InstitutionRulesCurriculumVersionDto._();

  factory InstitutionRulesCurriculumVersionDto([
    void updates(InstitutionRulesCurriculumVersionDtoBuilder b),
  ]) = _$InstitutionRulesCurriculumVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesCurriculumVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCurriculumVersionDto> get serializer =>
      _$InstitutionRulesCurriculumVersionDtoSerializer();
}

class _$InstitutionRulesCurriculumVersionDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesCurriculumVersionDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCurriculumVersionDto,
    _$InstitutionRulesCurriculumVersionDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCurriculumVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCurriculumVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'source_document_ref';
    yield serializers.serialize(
      object.sourceDocumentRef,
      specifiedType: const FullType(String),
    );
    if (object.duration != null) {
      yield r'duration';
      yield serializers.serialize(
        object.duration,
        specifiedType: const FullType.nullable(InstitutionRulesDurationDto),
      );
    }
    if (object.credit != null) {
      yield r'credit';
      yield serializers.serialize(
        object.credit,
        specifiedType: const FullType.nullable(InstitutionRulesCreditDto),
      );
    }
    if (object.grading != null) {
      yield r'grading';
      yield serializers.serialize(
        object.grading,
        specifiedType: const FullType.nullable(InstitutionRulesGradingDto),
      );
    }
    if (object.practical != null) {
      yield r'practical';
      yield serializers.serialize(
        object.practical,
        specifiedType: const FullType.nullable(InstitutionRulesPracticalDto),
      );
    }
    if (object.attachment != null) {
      yield r'attachment';
      yield serializers.serialize(
        object.attachment,
        specifiedType: const FullType.nullable(InstitutionRulesAttachmentDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCurriculumVersionDto object, {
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
    required InstitutionRulesCurriculumVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        case r'source_document_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceDocumentRef = valueDes;
          break;
        case r'duration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionRulesDurationDto,
                    ),
                  )
                  as InstitutionRulesDurationDto?;
          if (valueDes == null) continue;
          result.duration.replace(valueDes);
          break;
        case r'credit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionRulesCreditDto,
                    ),
                  )
                  as InstitutionRulesCreditDto?;
          if (valueDes == null) continue;
          result.credit.replace(valueDes);
          break;
        case r'grading':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionRulesGradingDto,
                    ),
                  )
                  as InstitutionRulesGradingDto?;
          if (valueDes == null) continue;
          result.grading.replace(valueDes);
          break;
        case r'practical':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionRulesPracticalDto,
                    ),
                  )
                  as InstitutionRulesPracticalDto?;
          if (valueDes == null) continue;
          result.practical.replace(valueDes);
          break;
        case r'attachment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionRulesAttachmentDto,
                    ),
                  )
                  as InstitutionRulesAttachmentDto?;
          if (valueDes == null) continue;
          result.attachment.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesCurriculumVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCurriculumVersionDtoBuilder();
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
