//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_draft_response_dto.g.dart';

/// InstitutionRulesDraftResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [subjectId]
/// * [subjectName]
/// * [baseVersionNo]
/// * [sourceDocumentRef]
/// * [sourceDocumentDate]
/// * [content] - What the version will record.
/// * [draftDigest]
/// * [createdAt]
/// * [authoredByCaller] - The caller drafted it and cannot publish it.
/// * [current] - False once a newer draft or version exists: it can only be withdrawn.
/// * [actedBy] - The caller.
@BuiltValue()
abstract class InstitutionRulesDraftResponseDto
    implements
        Built<InstitutionRulesDraftResponseDto,
            InstitutionRulesDraftResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'subject_name')
  String get subjectName;

  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  @BuiltValueField(wireName: r'source_document_ref')
  String get sourceDocumentRef;

  @BuiltValueField(wireName: r'source_document_date')
  Date get sourceDocumentDate;

  /// What the version will record.
  @BuiltValueField(wireName: r'content')
  BuiltMap<String, JsonObject?> get content;

  @BuiltValueField(wireName: r'draft_digest')
  String get draftDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// The caller drafted it and cannot publish it.
  @BuiltValueField(wireName: r'authored_by_caller')
  bool get authoredByCaller;

  /// False once a newer draft or version exists: it can only be withdrawn.
  @BuiltValueField(wireName: r'current')
  bool get current;

  /// The caller.
  @BuiltValueField(wireName: r'acted_by')
  String get actedBy;

  InstitutionRulesDraftResponseDto._();

  factory InstitutionRulesDraftResponseDto(
          [void updates(InstitutionRulesDraftResponseDtoBuilder b)]) =
      _$InstitutionRulesDraftResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesDraftResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesDraftResponseDto> get serializer =>
      _$InstitutionRulesDraftResponseDtoSerializer();
}

class _$InstitutionRulesDraftResponseDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesDraftResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesDraftResponseDto,
    _$InstitutionRulesDraftResponseDto
  ];

  @override
  final String wireName = r'InstitutionRulesDraftResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesDraftResponseDto object, {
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
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'subject_name';
    yield serializers.serialize(
      object.subjectName,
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
    yield r'source_document_date';
    yield serializers.serialize(
      object.sourceDocumentDate,
      specifiedType: const FullType(Date),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
    yield r'draft_digest';
    yield serializers.serialize(
      object.draftDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'authored_by_caller';
    yield serializers.serialize(
      object.authoredByCaller,
      specifiedType: const FullType(bool),
    );
    yield r'current';
    yield serializers.serialize(
      object.current,
      specifiedType: const FullType(bool),
    );
    yield r'acted_by';
    yield serializers.serialize(
      object.actedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesDraftResponseDto object, {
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
    required InstitutionRulesDraftResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'subject_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectId = valueDes;
          break;
        case r'subject_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectName = valueDes;
          break;
        case r'base_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersionNo = valueDes;
          break;
        case r'source_document_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceDocumentRef = valueDes;
          break;
        case r'source_document_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.sourceDocumentDate = valueDes;
          break;
        case r'content':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.content.replace(valueDes);
          break;
        case r'draft_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftDigest = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'authored_by_caller':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.authoredByCaller = valueDes;
          break;
        case r'current':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.current = valueDes;
          break;
        case r'acted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.actedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesDraftResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesDraftResponseDtoBuilder();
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
