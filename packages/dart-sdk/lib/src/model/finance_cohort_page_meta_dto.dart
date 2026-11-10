//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_cohort_page_meta_dto.g.dart';

/// FinanceCohortPageMetaDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
/// * [generation]
/// * [pageCount]
/// * [cohortTotal]
/// * [completeness]
/// * [asOf]
/// * [scopeDigest]
@BuiltValue()
abstract class FinanceCohortPageMetaDto
    implements
        Built<FinanceCohortPageMetaDto, FinanceCohortPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'generation')
  String get generation;

  @BuiltValueField(wireName: r'page_count')
  num get pageCount;

  @BuiltValueField(wireName: r'cohort_total')
  num get cohortTotal;

  @BuiltValueField(wireName: r'completeness')
  FinanceCohortPageMetaDtoCompletenessEnum get completeness;
  // enum completenessEnum {  SNAPSHOT,  };

  @BuiltValueField(wireName: r'as_of')
  DateTime get asOf;

  @BuiltValueField(wireName: r'scope_digest')
  String get scopeDigest;

  FinanceCohortPageMetaDto._();

  factory FinanceCohortPageMetaDto([
    void updates(FinanceCohortPageMetaDtoBuilder b),
  ]) = _$FinanceCohortPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceCohortPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceCohortPageMetaDto> get serializer =>
      _$FinanceCohortPageMetaDtoSerializer();
}

class _$FinanceCohortPageMetaDtoSerializer
    implements PrimitiveSerializer<FinanceCohortPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    FinanceCohortPageMetaDto,
    _$FinanceCohortPageMetaDto,
  ];

  @override
  final String wireName = r'FinanceCohortPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceCohortPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'generation';
    yield serializers.serialize(
      object.generation,
      specifiedType: const FullType(String),
    );
    yield r'page_count';
    yield serializers.serialize(
      object.pageCount,
      specifiedType: const FullType(num),
    );
    yield r'cohort_total';
    yield serializers.serialize(
      object.cohortTotal,
      specifiedType: const FullType(num),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(FinanceCohortPageMetaDtoCompletenessEnum),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
    yield r'scope_digest';
    yield serializers.serialize(
      object.scopeDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceCohortPageMetaDto object, {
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
    required FinanceCohortPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'generation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.generation = valueDes;
          break;
        case r'page_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.pageCount = valueDes;
          break;
        case r'cohort_total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.cohortTotal = valueDes;
          break;
        case r'completeness':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              FinanceCohortPageMetaDtoCompletenessEnum,
            ),
          ) as FinanceCohortPageMetaDtoCompletenessEnum;
          result.completeness = valueDes;
          break;
        case r'as_of':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.asOf = valueDes;
          break;
        case r'scope_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.scopeDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceCohortPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceCohortPageMetaDtoBuilder();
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

class FinanceCohortPageMetaDtoCompletenessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SNAPSHOT')
  static const FinanceCohortPageMetaDtoCompletenessEnum SNAPSHOT =
      _$financeCohortPageMetaDtoCompletenessEnum_SNAPSHOT;

  static Serializer<FinanceCohortPageMetaDtoCompletenessEnum> get serializer =>
      _$financeCohortPageMetaDtoCompletenessEnumSerializer;

  const FinanceCohortPageMetaDtoCompletenessEnum._(String name) : super(name);

  static BuiltSet<FinanceCohortPageMetaDtoCompletenessEnum> get values =>
      _$financeCohortPageMetaDtoCompletenessEnumValues;
  static FinanceCohortPageMetaDtoCompletenessEnum valueOf(String name) =>
      _$financeCohortPageMetaDtoCompletenessEnumValueOf(name);
}
