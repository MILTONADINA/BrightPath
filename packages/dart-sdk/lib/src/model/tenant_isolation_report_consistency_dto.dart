//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_isolation_report_consistency_dto.g.dart';

/// TenantIsolationReportConsistencyDto
///
/// Properties:
/// * [label]
/// * [labels]
/// * [completeExactCohort]
/// * [asOf]
/// * [statement]
@BuiltValue()
abstract class TenantIsolationReportConsistencyDto
    implements
        Built<
          TenantIsolationReportConsistencyDto,
          TenantIsolationReportConsistencyDtoBuilder
        > {
  @BuiltValueField(wireName: r'label')
  TenantIsolationReportConsistencyDtoLabelEnum get label;
  // enum labelEnum {  EMPTY,  LIVE,  SNAPSHOT,  CAPPED,  SOURCE_CHANGED,  SCOPE_CHANGED,  TIMED_OUT,  ESTIMATE,  };

  @BuiltValueField(wireName: r'labels')
  BuiltList<String> get labels;

  @BuiltValueField(wireName: r'complete_exact_cohort')
  bool get completeExactCohort;

  @BuiltValueField(wireName: r'as_of')
  String get asOf;

  @BuiltValueField(wireName: r'statement')
  String get statement;

  TenantIsolationReportConsistencyDto._();

  factory TenantIsolationReportConsistencyDto([
    void updates(TenantIsolationReportConsistencyDtoBuilder b),
  ]) = _$TenantIsolationReportConsistencyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantIsolationReportConsistencyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantIsolationReportConsistencyDto> get serializer =>
      _$TenantIsolationReportConsistencyDtoSerializer();
}

class _$TenantIsolationReportConsistencyDtoSerializer
    implements PrimitiveSerializer<TenantIsolationReportConsistencyDto> {
  @override
  final Iterable<Type> types = const [
    TenantIsolationReportConsistencyDto,
    _$TenantIsolationReportConsistencyDto,
  ];

  @override
  final String wireName = r'TenantIsolationReportConsistencyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantIsolationReportConsistencyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(
        TenantIsolationReportConsistencyDtoLabelEnum,
      ),
    );
    yield r'labels';
    yield serializers.serialize(
      object.labels,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'complete_exact_cohort';
    yield serializers.serialize(
      object.completeExactCohort,
      specifiedType: const FullType(bool),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(String),
    );
    yield r'statement';
    yield serializers.serialize(
      object.statement,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantIsolationReportConsistencyDto object, {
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
    required TenantIsolationReportConsistencyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenantIsolationReportConsistencyDtoLabelEnum,
                    ),
                  )
                  as TenantIsolationReportConsistencyDtoLabelEnum;
          result.label = valueDes;
          break;
        case r'labels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.labels.replace(valueDes);
          break;
        case r'complete_exact_cohort':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.completeExactCohort = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.asOf = valueDes;
          break;
        case r'statement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.statement = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenantIsolationReportConsistencyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantIsolationReportConsistencyDtoBuilder();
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

class TenantIsolationReportConsistencyDtoLabelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EMPTY')
  static const TenantIsolationReportConsistencyDtoLabelEnum EMPTY =
      _$tenantIsolationReportConsistencyDtoLabelEnum_EMPTY;
  @BuiltValueEnumConst(wireName: r'LIVE')
  static const TenantIsolationReportConsistencyDtoLabelEnum LIVE =
      _$tenantIsolationReportConsistencyDtoLabelEnum_LIVE;
  @BuiltValueEnumConst(wireName: r'SNAPSHOT')
  static const TenantIsolationReportConsistencyDtoLabelEnum SNAPSHOT =
      _$tenantIsolationReportConsistencyDtoLabelEnum_SNAPSHOT;
  @BuiltValueEnumConst(wireName: r'CAPPED')
  static const TenantIsolationReportConsistencyDtoLabelEnum CAPPED =
      _$tenantIsolationReportConsistencyDtoLabelEnum_CAPPED;
  @BuiltValueEnumConst(wireName: r'SOURCE_CHANGED')
  static const TenantIsolationReportConsistencyDtoLabelEnum SOURCE_CHANGED =
      _$tenantIsolationReportConsistencyDtoLabelEnum_SOURCE_CHANGED;
  @BuiltValueEnumConst(wireName: r'SCOPE_CHANGED')
  static const TenantIsolationReportConsistencyDtoLabelEnum SCOPE_CHANGED =
      _$tenantIsolationReportConsistencyDtoLabelEnum_SCOPE_CHANGED;
  @BuiltValueEnumConst(wireName: r'TIMED_OUT')
  static const TenantIsolationReportConsistencyDtoLabelEnum TIMED_OUT =
      _$tenantIsolationReportConsistencyDtoLabelEnum_TIMED_OUT;
  @BuiltValueEnumConst(wireName: r'ESTIMATE')
  static const TenantIsolationReportConsistencyDtoLabelEnum ESTIMATE =
      _$tenantIsolationReportConsistencyDtoLabelEnum_ESTIMATE;

  static Serializer<TenantIsolationReportConsistencyDtoLabelEnum>
  get serializer => _$tenantIsolationReportConsistencyDtoLabelEnumSerializer;

  const TenantIsolationReportConsistencyDtoLabelEnum._(String name)
    : super(name);

  static BuiltSet<TenantIsolationReportConsistencyDtoLabelEnum> get values =>
      _$tenantIsolationReportConsistencyDtoLabelEnumValues;
  static TenantIsolationReportConsistencyDtoLabelEnum valueOf(String name) =>
      _$tenantIsolationReportConsistencyDtoLabelEnumValueOf(name);
}
