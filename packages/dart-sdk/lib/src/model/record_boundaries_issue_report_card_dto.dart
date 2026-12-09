//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_issue_report_card_dto.g.dart';

/// RecordBoundariesIssueReportCardDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same issue
/// * [studentId] - students.id of the learner
/// * [termId] - terms.id of the reporting period
/// * [classSectionId] - Cohort (class section) the grades were published for
/// * [templateId]
/// * [locale]
/// * [fields] - Optional approved fields; rank, position and GPA fields are refused
@BuiltValue()
abstract class RecordBoundariesIssueReportCardDto
    implements
        Built<
          RecordBoundariesIssueReportCardDto,
          RecordBoundariesIssueReportCardDtoBuilder
        > {
  /// Client intent; a replay returns the same issue
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// students.id of the learner
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// terms.id of the reporting period
  @BuiltValueField(wireName: r'term_id')
  String get termId;

  /// Cohort (class section) the grades were published for
  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  @BuiltValueField(wireName: r'template_id')
  RecordBoundariesIssueReportCardDtoTemplateIdEnum get templateId;
  // enum templateIdEnum {  report-card-standard-v1,  };

  @BuiltValueField(wireName: r'locale')
  RecordBoundariesIssueReportCardDtoLocaleEnum get locale;
  // enum localeEnum {  en,  };

  /// Optional approved fields; rank, position and GPA fields are refused
  @BuiltValueField(wireName: r'fields')
  BuiltList<String>? get fields;

  RecordBoundariesIssueReportCardDto._();

  factory RecordBoundariesIssueReportCardDto([
    void updates(RecordBoundariesIssueReportCardDtoBuilder b),
  ]) = _$RecordBoundariesIssueReportCardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesIssueReportCardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesIssueReportCardDto> get serializer =>
      _$RecordBoundariesIssueReportCardDtoSerializer();
}

class _$RecordBoundariesIssueReportCardDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesIssueReportCardDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesIssueReportCardDto,
    _$RecordBoundariesIssueReportCardDto,
  ];

  @override
  final String wireName = r'RecordBoundariesIssueReportCardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesIssueReportCardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    yield r'template_id';
    yield serializers.serialize(
      object.templateId,
      specifiedType: const FullType(
        RecordBoundariesIssueReportCardDtoTemplateIdEnum,
      ),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(
        RecordBoundariesIssueReportCardDtoLocaleEnum,
      ),
    );
    if (object.fields != null) {
      yield r'fields';
      yield serializers.serialize(
        object.fields,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesIssueReportCardDto object, {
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
    required RecordBoundariesIssueReportCardDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'template_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesIssueReportCardDtoTemplateIdEnum,
                    ),
                  )
                  as RecordBoundariesIssueReportCardDtoTemplateIdEnum;
          result.templateId = valueDes;
          break;
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesIssueReportCardDtoLocaleEnum,
                    ),
                  )
                  as RecordBoundariesIssueReportCardDtoLocaleEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesIssueReportCardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesIssueReportCardDtoBuilder();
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

class RecordBoundariesIssueReportCardDtoTemplateIdEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'report-card-standard-v1')
  static const RecordBoundariesIssueReportCardDtoTemplateIdEnum
  reportCardStandardV1 =
      _$recordBoundariesIssueReportCardDtoTemplateIdEnum_reportCardStandardV1;

  static Serializer<RecordBoundariesIssueReportCardDtoTemplateIdEnum>
  get serializer =>
      _$recordBoundariesIssueReportCardDtoTemplateIdEnumSerializer;

  const RecordBoundariesIssueReportCardDtoTemplateIdEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesIssueReportCardDtoTemplateIdEnum>
  get values => _$recordBoundariesIssueReportCardDtoTemplateIdEnumValues;
  static RecordBoundariesIssueReportCardDtoTemplateIdEnum valueOf(
    String name,
  ) => _$recordBoundariesIssueReportCardDtoTemplateIdEnumValueOf(name);
}

class RecordBoundariesIssueReportCardDtoLocaleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'en')
  static const RecordBoundariesIssueReportCardDtoLocaleEnum en =
      _$recordBoundariesIssueReportCardDtoLocaleEnum_en;

  static Serializer<RecordBoundariesIssueReportCardDtoLocaleEnum>
  get serializer => _$recordBoundariesIssueReportCardDtoLocaleEnumSerializer;

  const RecordBoundariesIssueReportCardDtoLocaleEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesIssueReportCardDtoLocaleEnum> get values =>
      _$recordBoundariesIssueReportCardDtoLocaleEnumValues;
  static RecordBoundariesIssueReportCardDtoLocaleEnum valueOf(String name) =>
      _$recordBoundariesIssueReportCardDtoLocaleEnumValueOf(name);
}
