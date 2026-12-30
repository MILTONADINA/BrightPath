//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundary_calendar_term_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_calendar_view_dto.g.dart';

/// RecordBoundaryCalendarViewDto
///
/// Properties:
/// * [id]
/// * [academicYearId]
/// * [versionNo]
/// * [status]
/// * [publishedAt]
/// * [terms]
/// * [legacyTerms] - Publish responses only: whether the term rows that journeys read were written. Only a standalone school has them written; other tenants keep their hand-entered terms.
@BuiltValue()
abstract class RecordBoundaryCalendarViewDto
    implements
        Built<RecordBoundaryCalendarViewDto,
            RecordBoundaryCalendarViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  RecordBoundaryCalendarViewDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  superseded,  };

  @BuiltValueField(wireName: r'published_at')
  String? get publishedAt;

  @BuiltValueField(wireName: r'terms')
  BuiltList<RecordBoundaryCalendarTermViewDto> get terms;

  /// Publish responses only: whether the term rows that journeys read were written. Only a standalone school has them written; other tenants keep their hand-entered terms.
  @BuiltValueField(wireName: r'legacy_terms')
  RecordBoundaryCalendarViewDtoLegacyTermsEnum? get legacyTerms;
  // enum legacyTermsEnum {  written,  not_written_school_not_standalone,  };

  RecordBoundaryCalendarViewDto._();

  factory RecordBoundaryCalendarViewDto(
          [void updates(RecordBoundaryCalendarViewDtoBuilder b)]) =
      _$RecordBoundaryCalendarViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCalendarViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCalendarViewDto> get serializer =>
      _$RecordBoundaryCalendarViewDtoSerializer();
}

class _$RecordBoundaryCalendarViewDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCalendarViewDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCalendarViewDto,
    _$RecordBoundaryCalendarViewDto
  ];

  @override
  final String wireName = r'RecordBoundaryCalendarViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCalendarViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecordBoundaryCalendarViewDtoStatusEnum),
    );
    if (object.publishedAt != null) {
      yield r'published_at';
      yield serializers.serialize(
        object.publishedAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'terms';
    yield serializers.serialize(
      object.terms,
      specifiedType: const FullType(
          BuiltList, [FullType(RecordBoundaryCalendarTermViewDto)]),
    );
    if (object.legacyTerms != null) {
      yield r'legacy_terms';
      yield serializers.serialize(
        object.legacyTerms,
        specifiedType:
            const FullType(RecordBoundaryCalendarViewDtoLegacyTermsEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryCalendarViewDto object, {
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
    required RecordBoundaryCalendarViewDtoBuilder result,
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
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RecordBoundaryCalendarViewDtoStatusEnum),
          ) as RecordBoundaryCalendarViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'terms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecordBoundaryCalendarTermViewDto)]),
          ) as BuiltList<RecordBoundaryCalendarTermViewDto>;
          result.terms.replace(valueDes);
          break;
        case r'legacy_terms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RecordBoundaryCalendarViewDtoLegacyTermsEnum),
          ) as RecordBoundaryCalendarViewDtoLegacyTermsEnum;
          result.legacyTerms = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryCalendarViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCalendarViewDtoBuilder();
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

class RecordBoundaryCalendarViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const RecordBoundaryCalendarViewDtoStatusEnum draft =
      _$recordBoundaryCalendarViewDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const RecordBoundaryCalendarViewDtoStatusEnum published =
      _$recordBoundaryCalendarViewDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const RecordBoundaryCalendarViewDtoStatusEnum superseded =
      _$recordBoundaryCalendarViewDtoStatusEnum_superseded;

  static Serializer<RecordBoundaryCalendarViewDtoStatusEnum> get serializer =>
      _$recordBoundaryCalendarViewDtoStatusEnumSerializer;

  const RecordBoundaryCalendarViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecordBoundaryCalendarViewDtoStatusEnum> get values =>
      _$recordBoundaryCalendarViewDtoStatusEnumValues;
  static RecordBoundaryCalendarViewDtoStatusEnum valueOf(String name) =>
      _$recordBoundaryCalendarViewDtoStatusEnumValueOf(name);
}

class RecordBoundaryCalendarViewDtoLegacyTermsEnum extends EnumClass {
  /// Publish responses only: whether the term rows that journeys read were written. Only a standalone school has them written; other tenants keep their hand-entered terms.
  @BuiltValueEnumConst(wireName: r'written')
  static const RecordBoundaryCalendarViewDtoLegacyTermsEnum written =
      _$recordBoundaryCalendarViewDtoLegacyTermsEnum_written;

  /// Publish responses only: whether the term rows that journeys read were written. Only a standalone school has them written; other tenants keep their hand-entered terms.
  @BuiltValueEnumConst(wireName: r'not_written_school_not_standalone')
  static const RecordBoundaryCalendarViewDtoLegacyTermsEnum
      notWrittenSchoolNotStandalone =
      _$recordBoundaryCalendarViewDtoLegacyTermsEnum_notWrittenSchoolNotStandalone;

  static Serializer<RecordBoundaryCalendarViewDtoLegacyTermsEnum>
      get serializer =>
          _$recordBoundaryCalendarViewDtoLegacyTermsEnumSerializer;

  const RecordBoundaryCalendarViewDtoLegacyTermsEnum._(String name)
      : super(name);

  static BuiltSet<RecordBoundaryCalendarViewDtoLegacyTermsEnum> get values =>
      _$recordBoundaryCalendarViewDtoLegacyTermsEnumValues;
  static RecordBoundaryCalendarViewDtoLegacyTermsEnum valueOf(String name) =>
      _$recordBoundaryCalendarViewDtoLegacyTermsEnumValueOf(name);
}
