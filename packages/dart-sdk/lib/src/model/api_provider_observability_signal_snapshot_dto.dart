//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_provider_observability_signal_series_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_provider_observability_signal_snapshot_dto.g.dart';

/// ApiProviderObservabilitySignalSnapshotDto
///
/// Properties:
/// * [signals]
/// * [refusedTotal]
/// * [budgetConfigStatus]
/// * [budgetConfigVersion]
@BuiltValue()
abstract class ApiProviderObservabilitySignalSnapshotDto
    implements
        Built<
          ApiProviderObservabilitySignalSnapshotDto,
          ApiProviderObservabilitySignalSnapshotDtoBuilder
        > {
  @BuiltValueField(wireName: r'signals')
  BuiltList<ApiProviderObservabilitySignalSeriesDto> get signals;

  @BuiltValueField(wireName: r'refused_total')
  num get refusedTotal;

  @BuiltValueField(wireName: r'budget_config_status')
  ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum
  get budgetConfigStatus;
  // enum budgetConfigStatusEnum {  approved,  provisional,  };

  @BuiltValueField(wireName: r'budget_config_version')
  String get budgetConfigVersion;

  ApiProviderObservabilitySignalSnapshotDto._();

  factory ApiProviderObservabilitySignalSnapshotDto([
    void updates(ApiProviderObservabilitySignalSnapshotDtoBuilder b),
  ]) = _$ApiProviderObservabilitySignalSnapshotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiProviderObservabilitySignalSnapshotDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiProviderObservabilitySignalSnapshotDto> get serializer =>
      _$ApiProviderObservabilitySignalSnapshotDtoSerializer();
}

class _$ApiProviderObservabilitySignalSnapshotDtoSerializer
    implements PrimitiveSerializer<ApiProviderObservabilitySignalSnapshotDto> {
  @override
  final Iterable<Type> types = const [
    ApiProviderObservabilitySignalSnapshotDto,
    _$ApiProviderObservabilitySignalSnapshotDto,
  ];

  @override
  final String wireName = r'ApiProviderObservabilitySignalSnapshotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiProviderObservabilitySignalSnapshotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'signals';
    yield serializers.serialize(
      object.signals,
      specifiedType: const FullType(BuiltList, [
        FullType(ApiProviderObservabilitySignalSeriesDto),
      ]),
    );
    yield r'refused_total';
    yield serializers.serialize(
      object.refusedTotal,
      specifiedType: const FullType(num),
    );
    yield r'budget_config_status';
    yield serializers.serialize(
      object.budgetConfigStatus,
      specifiedType: const FullType(
        ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum,
      ),
    );
    yield r'budget_config_version';
    yield serializers.serialize(
      object.budgetConfigVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiProviderObservabilitySignalSnapshotDto object, {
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
    required ApiProviderObservabilitySignalSnapshotDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'signals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ApiProviderObservabilitySignalSeriesDto),
                    ]),
                  )
                  as BuiltList<ApiProviderObservabilitySignalSeriesDto>;
          result.signals.replace(valueDes);
          break;
        case r'refused_total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.refusedTotal = valueDes;
          break;
        case r'budget_config_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum,
                    ),
                  )
                  as ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum;
          result.budgetConfigStatus = valueDes;
          break;
        case r'budget_config_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.budgetConfigVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiProviderObservabilitySignalSnapshotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiProviderObservabilitySignalSnapshotDtoBuilder();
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

class ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum
  approved =
      _$apiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'provisional')
  static const ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum
  provisional =
      _$apiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum_provisional;

  static Serializer<
    ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum
  >
  get serializer =>
      _$apiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnumSerializer;

  const ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum
  >
  get values =>
      _$apiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnumValues;
  static ApiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnum
  valueOf(String name) =>
      _$apiProviderObservabilitySignalSnapshotDtoBudgetConfigStatusEnumValueOf(
        name,
      );
}
