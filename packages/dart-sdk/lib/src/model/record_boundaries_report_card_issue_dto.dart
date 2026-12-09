//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundaries_report_card_delivery_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_report_card_issue_dto.g.dart';

/// RecordBoundariesReportCardIssueDto
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [termId]
/// * [classSectionId]
/// * [contentDigest] - sha256 content address of the issued document
/// * [sourceDigests] - sha256 of each exact published grade version
/// * [policyDigest]
/// * [templateId]
/// * [templateHash]
/// * [locale]
/// * [fields]
/// * [publicationState] - Publication state; independent of delivery
/// * [supersedesId]
/// * [supersededById]
/// * [isCurrent] - True only for the current issue of its lineage
/// * [reason]
/// * [issuedAt]
/// * [document] - Rendered document; present only for the current issue
/// * [deliveries] - Per-channel delivery state, separate from publication
@BuiltValue()
abstract class RecordBoundariesReportCardIssueDto
    implements
        Built<
          RecordBoundariesReportCardIssueDto,
          RecordBoundariesReportCardIssueDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'term_id')
  String get termId;

  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  /// sha256 content address of the issued document
  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  /// sha256 of each exact published grade version
  @BuiltValueField(wireName: r'source_digests')
  BuiltList<String> get sourceDigests;

  @BuiltValueField(wireName: r'policy_digest')
  String get policyDigest;

  @BuiltValueField(wireName: r'template_id')
  String get templateId;

  @BuiltValueField(wireName: r'template_hash')
  String get templateHash;

  @BuiltValueField(wireName: r'locale')
  String get locale;

  @BuiltValueField(wireName: r'fields')
  BuiltList<String> get fields;

  /// Publication state; independent of delivery
  @BuiltValueField(wireName: r'publication_state')
  RecordBoundariesReportCardIssueDtoPublicationStateEnum get publicationState;
  // enum publicationStateEnum {  PUBLISHED,  };

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'superseded_by_id')
  String? get supersededById;

  /// True only for the current issue of its lineage
  @BuiltValueField(wireName: r'is_current')
  bool get isCurrent;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'issued_at')
  DateTime get issuedAt;

  /// Rendered document; present only for the current issue
  @BuiltValueField(wireName: r'document')
  BuiltMap<String, JsonObject?>? get document;

  /// Per-channel delivery state, separate from publication
  @BuiltValueField(wireName: r'deliveries')
  BuiltList<RecordBoundariesReportCardDeliveryDto> get deliveries;

  RecordBoundariesReportCardIssueDto._();

  factory RecordBoundariesReportCardIssueDto([
    void updates(RecordBoundariesReportCardIssueDtoBuilder b),
  ]) = _$RecordBoundariesReportCardIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesReportCardIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesReportCardIssueDto> get serializer =>
      _$RecordBoundariesReportCardIssueDtoSerializer();
}

class _$RecordBoundariesReportCardIssueDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesReportCardIssueDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesReportCardIssueDto,
    _$RecordBoundariesReportCardIssueDto,
  ];

  @override
  final String wireName = r'RecordBoundariesReportCardIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesReportCardIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'term_id';
    yield serializers.serialize(
      object.termId,
      specifiedType: const FullType(String),
    );
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'content_digest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'source_digests';
    yield serializers.serialize(
      object.sourceDigests,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'policy_digest';
    yield serializers.serialize(
      object.policyDigest,
      specifiedType: const FullType(String),
    );
    yield r'template_id';
    yield serializers.serialize(
      object.templateId,
      specifiedType: const FullType(String),
    );
    yield r'template_hash';
    yield serializers.serialize(
      object.templateHash,
      specifiedType: const FullType(String),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(String),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'publication_state';
    yield serializers.serialize(
      object.publicationState,
      specifiedType: const FullType(
        RecordBoundariesReportCardIssueDtoPublicationStateEnum,
      ),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'superseded_by_id';
    yield object.supersededById == null
        ? null
        : serializers.serialize(
            object.supersededById,
            specifiedType: const FullType.nullable(String),
          );
    yield r'is_current';
    yield serializers.serialize(
      object.isCurrent,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'issued_at';
    yield serializers.serialize(
      object.issuedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'document';
    yield object.document == null
        ? null
        : serializers.serialize(
            object.document,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
    yield r'deliveries';
    yield serializers.serialize(
      object.deliveries,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundariesReportCardDeliveryDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesReportCardIssueDto object, {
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
    required RecordBoundariesReportCardIssueDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'content_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'source_digests':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.sourceDigests.replace(valueDes);
          break;
        case r'policy_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyDigest = valueDes;
          break;
        case r'template_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.templateId = valueDes;
          break;
        case r'template_hash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.templateHash = valueDes;
          break;
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locale = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fields.replace(valueDes);
          break;
        case r'publication_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesReportCardIssueDtoPublicationStateEnum,
                    ),
                  )
                  as RecordBoundariesReportCardIssueDtoPublicationStateEnum;
          result.publicationState = valueDes;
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
        case r'superseded_by_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededById = valueDes;
          break;
        case r'is_current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isCurrent = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'issued_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.issuedAt = valueDes;
          break;
        case r'document':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.document.replace(valueDes);
          break;
        case r'deliveries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordBoundariesReportCardDeliveryDto),
                    ]),
                  )
                  as BuiltList<RecordBoundariesReportCardDeliveryDto>;
          result.deliveries.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesReportCardIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesReportCardIssueDtoBuilder();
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

class RecordBoundariesReportCardIssueDtoPublicationStateEnum extends EnumClass {
  /// Publication state; independent of delivery
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const RecordBoundariesReportCardIssueDtoPublicationStateEnum
  PUBLISHED =
      _$recordBoundariesReportCardIssueDtoPublicationStateEnum_PUBLISHED;

  static Serializer<RecordBoundariesReportCardIssueDtoPublicationStateEnum>
  get serializer =>
      _$recordBoundariesReportCardIssueDtoPublicationStateEnumSerializer;

  const RecordBoundariesReportCardIssueDtoPublicationStateEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesReportCardIssueDtoPublicationStateEnum>
  get values => _$recordBoundariesReportCardIssueDtoPublicationStateEnumValues;
  static RecordBoundariesReportCardIssueDtoPublicationStateEnum valueOf(
    String name,
  ) => _$recordBoundariesReportCardIssueDtoPublicationStateEnumValueOf(name);
}
