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

part 'institution_rules_curriculum_version_response_dto.g.dart';

/// InstitutionRulesCurriculumVersionResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [supersedesId]
/// * [sourceDocumentRef]
/// * [createdAt]
/// * [replayed] - True when the intent replayed a stored version.
/// * [programmeId]
/// * [duration]
/// * [credit]
/// * [grading]
/// * [practical]
/// * [attachment]
@BuiltValue()
abstract class InstitutionRulesCurriculumVersionResponseDto
    implements
        Built<
          InstitutionRulesCurriculumVersionResponseDto,
          InstitutionRulesCurriculumVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'source_document_ref')
  String get sourceDocumentRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// True when the intent replayed a stored version.
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  @BuiltValueField(wireName: r'duration')
  InstitutionRulesDurationDto get duration;

  @BuiltValueField(wireName: r'credit')
  InstitutionRulesCreditDto get credit;

  @BuiltValueField(wireName: r'grading')
  InstitutionRulesGradingDto get grading;

  @BuiltValueField(wireName: r'practical')
  InstitutionRulesPracticalDto get practical;

  @BuiltValueField(wireName: r'attachment')
  InstitutionRulesAttachmentDto get attachment;

  InstitutionRulesCurriculumVersionResponseDto._();

  factory InstitutionRulesCurriculumVersionResponseDto([
    void updates(InstitutionRulesCurriculumVersionResponseDtoBuilder b),
  ]) = _$InstitutionRulesCurriculumVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    InstitutionRulesCurriculumVersionResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCurriculumVersionResponseDto>
  get serializer => _$InstitutionRulesCurriculumVersionResponseDtoSerializer();
}

class _$InstitutionRulesCurriculumVersionResponseDtoSerializer
    implements
        PrimitiveSerializer<InstitutionRulesCurriculumVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCurriculumVersionResponseDto,
    _$InstitutionRulesCurriculumVersionResponseDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCurriculumVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCurriculumVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'source_document_ref';
    yield serializers.serialize(
      object.sourceDocumentRef,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'duration';
    yield serializers.serialize(
      object.duration,
      specifiedType: const FullType(InstitutionRulesDurationDto),
    );
    yield r'credit';
    yield serializers.serialize(
      object.credit,
      specifiedType: const FullType(InstitutionRulesCreditDto),
    );
    yield r'grading';
    yield serializers.serialize(
      object.grading,
      specifiedType: const FullType(InstitutionRulesGradingDto),
    );
    yield r'practical';
    yield serializers.serialize(
      object.practical,
      specifiedType: const FullType(InstitutionRulesPracticalDto),
    );
    yield r'attachment';
    yield serializers.serialize(
      object.attachment,
      specifiedType: const FullType(InstitutionRulesAttachmentDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCurriculumVersionResponseDto object, {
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
    required InstitutionRulesCurriculumVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'programme_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeId = valueDes;
          break;
        case r'duration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InstitutionRulesDurationDto),
                  )
                  as InstitutionRulesDurationDto;
          result.duration.replace(valueDes);
          break;
        case r'credit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InstitutionRulesCreditDto),
                  )
                  as InstitutionRulesCreditDto;
          result.credit.replace(valueDes);
          break;
        case r'grading':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InstitutionRulesGradingDto),
                  )
                  as InstitutionRulesGradingDto;
          result.grading.replace(valueDes);
          break;
        case r'practical':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InstitutionRulesPracticalDto),
                  )
                  as InstitutionRulesPracticalDto;
          result.practical.replace(valueDes);
          break;
        case r'attachment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionRulesAttachmentDto,
                    ),
                  )
                  as InstitutionRulesAttachmentDto;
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
  InstitutionRulesCurriculumVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCurriculumVersionResponseDtoBuilder();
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
