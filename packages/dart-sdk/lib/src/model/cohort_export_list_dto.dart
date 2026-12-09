//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/cohort_export_job_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_list_dto.g.dart';

/// CohortExportListDto
///
/// Properties:
/// * [items]
/// * [pageCount]
/// * [completeness]
/// * [cohortTotal]
/// * [scopeDigest]
/// * [nextCursor]
@BuiltValue()
abstract class CohortExportListDto
    implements Built<CohortExportListDto, CohortExportListDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CohortExportJobDto> get items;

  @BuiltValueField(wireName: r'page_count')
  num get pageCount;

  @BuiltValueField(wireName: r'completeness')
  CohortExportListDtoCompletenessEnum get completeness;
  // enum completenessEnum {  LIVE,  };

  @BuiltValueField(wireName: r'cohort_total')
  num? get cohortTotal;

  @BuiltValueField(wireName: r'scope_digest')
  String get scopeDigest;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  CohortExportListDto._();

  factory CohortExportListDto([void updates(CohortExportListDtoBuilder b)]) =
      _$CohortExportListDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportListDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportListDto> get serializer =>
      _$CohortExportListDtoSerializer();
}

class _$CohortExportListDtoSerializer
    implements PrimitiveSerializer<CohortExportListDto> {
  @override
  final Iterable<Type> types = const [
    CohortExportListDto,
    _$CohortExportListDto,
  ];

  @override
  final String wireName = r'CohortExportListDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportListDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(CohortExportJobDto)]),
    );
    yield r'page_count';
    yield serializers.serialize(
      object.pageCount,
      specifiedType: const FullType(num),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(CohortExportListDtoCompletenessEnum),
    );
    if (object.cohortTotal != null) {
      yield r'cohort_total';
      yield serializers.serialize(
        object.cohortTotal,
        specifiedType: const FullType.nullable(num),
      );
    }
    yield r'scope_digest';
    yield serializers.serialize(
      object.scopeDigest,
      specifiedType: const FullType(String),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortExportListDto object, {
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
    required CohortExportListDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CohortExportJobDto),
                    ]),
                  )
                  as BuiltList<CohortExportJobDto>;
          result.items.replace(valueDes);
          break;
        case r'page_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.pageCount = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortExportListDtoCompletenessEnum,
                    ),
                  )
                  as CohortExportListDtoCompletenessEnum;
          result.completeness = valueDes;
          break;
        case r'cohort_total':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.cohortTotal = valueDes;
          break;
        case r'scope_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scopeDigest = valueDes;
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortExportListDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportListDtoBuilder();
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

class CohortExportListDtoCompletenessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE')
  static const CohortExportListDtoCompletenessEnum LIVE =
      _$cohortExportListDtoCompletenessEnum_LIVE;

  static Serializer<CohortExportListDtoCompletenessEnum> get serializer =>
      _$cohortExportListDtoCompletenessEnumSerializer;

  const CohortExportListDtoCompletenessEnum._(String name) : super(name);

  static BuiltSet<CohortExportListDtoCompletenessEnum> get values =>
      _$cohortExportListDtoCompletenessEnumValues;
  static CohortExportListDtoCompletenessEnum valueOf(String name) =>
      _$cohortExportListDtoCompletenessEnumValueOf(name);
}
